/**
 * TOTP (RFC 6238) 100% cliente — ADR-015. HMAC sobre el contador
 * ⌊unix/period⌋ con el truncado dinámico de HOTP (RFC 4226 §5.3),
 * calculado con Web Crypto. El campo `totp` del payload guarda el
 * secreto base32 normalizado; si la URI otpauth traía parámetros no
 * por defecto, guarda la URI normalizada (string mixto: así se
 * «respetan los parámetros del URI» sin salirse de `totp?: string`).
 *
 * Visualización y verificación solo en el editor: el servidor jamás ve
 * ni valida este campo (va dentro del payload cifrado).
 */
import { base32Decode, normalizeBase32 } from './base32';

export type TotpAlgorithm = 'SHA1' | 'SHA256' | 'SHA512';

export interface TotpSettings {
  /** Secreto en base32 canónico (mayúsculas, sin padding). */
  secret: string;
  /** 6–8 (RFC 4226); por defecto 6. */
  digits: number;
  /** Segundos por periodo; por defecto 30. */
  period: number;
  algorithm: TotpAlgorithm;
}

/** Defaults RFC: 6 dígitos, 30 s, SHA-1 (ADR-015). */
export const DEFAULT_TOTP_DIGITS = 6;
export const DEFAULT_TOTP_PERIOD = 30;
export const DEFAULT_TOTP_ALGORITHM: TotpAlgorithm = 'SHA1';

const HASHES: Record<TotpAlgorithm, string> = {
  SHA1: 'SHA-1',
  SHA256: 'SHA-256',
  SHA512: 'SHA-512',
};

/**
 * Lee lo que se pega en Configure y también el valor persistido en el
 * payload: secreto base32 suelto (defaults) o URI otpauth://totp/.
 * Lanza Error con mensaje apto para la UI en cualquier forma inválida.
 */
export function parseTotpValue(input: string): TotpSettings {
  const trimmed = input.trim();
  if (trimmed === '') {
    throw new Error('Pega un secreto base32 o una URI otpauth.');
  }

  if (/^otpauth:\/\//i.test(trimmed)) {
    return parseOtpauth(trimmed);
  }

  return {
    secret: normalizeBase32(trimmed),
    digits: DEFAULT_TOTP_DIGITS,
    period: DEFAULT_TOTP_PERIOD,
    algorithm: DEFAULT_TOTP_ALGORITHM,
  };
}

/**
 * Forma de guardar el campo `totp`: base32 suelto cuando todo es
 * default (el caso típico) y URI otpauth normalizada cuando hay
 * parámetros no por defecto. issuer/label no se guardan: el título del
 * secreto ya etiqueta (ADR-015).
 */
export function serializeTotp(settings: TotpSettings): string {
  const isDefault =
    settings.digits === DEFAULT_TOTP_DIGITS &&
    settings.period === DEFAULT_TOTP_PERIOD &&
    settings.algorithm === DEFAULT_TOTP_ALGORITHM;

  if (isDefault) {
    return settings.secret;
  }

  const params = new URLSearchParams({
    secret: settings.secret,
    digits: String(settings.digits),
    period: String(settings.period),
    algorithm: settings.algorithm,
  });

  return `otpauth://totp/?${params.toString()}`;
}

/** Código TOTP para un instante (por defecto, ahora mismo). */
export async function generateTotp(settings: TotpSettings, timestamp = Date.now()): Promise<string> {
  const counter = Math.floor(timestamp / 1000 / settings.period);

  // Contador de 8 bytes en big-endian (RFC 6238 exige T > 32 bits)
  const message = new ArrayBuffer(8);
  const view = new DataView(message);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);

  const key = await crypto.subtle.importKey(
    'raw',
    base32Decode(settings.secret),
    { name: 'HMAC', hash: HASHES[settings.algorithm] },
    false,
    ['sign'],
  );
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, message));

  // Truncado dinámico (RFC 4226 §5.3): offset del último nibble,
  // 31 bits con el bit de signo limpio y módulo 10^digits
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3];

  return String(binary % 10 ** settings.digits).padStart(settings.digits, '0');
}

/**
 * Comprueba un código contra la ventana ±1 periodo (desfase de reloj,
 * recomendación de resincronización de RFC 6238 §6). Feedback de UI:
 * no se persiste ni viaja a ningún servidor.
 */
export async function verifyTotp(code: string, settings: TotpSettings, timestamp = Date.now()): Promise<boolean> {
  const counter = Math.floor(timestamp / 1000 / settings.period);
  const wanted = code.replace(/\s+/g, '');

  for (const delta of [-1, 0, 1]) {
    if (counter + delta < 0) {
      continue;
    }
    if ((await generateTotp(settings, (counter + delta) * settings.period * 1000)) === wanted) {
      return true;
    }
  }

  return false;
}

/** Segundos restantes del periodo actual: 1..period. */
export function totpRemaining(period: number, timestamp = Date.now()): number {
  const seconds = Math.floor(timestamp / 1000);

  return period - (seconds % period);
}

/** otpauth://totp/[label]?secret=…&digits=…&period=…&algorithm=… */
function parseOtpauth(uri: string): TotpSettings {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    throw new Error('La URI otpauth no es válida.');
  }

  if (url.protocol.toLowerCase() !== 'otpauth:' || url.host.toLowerCase() !== 'totp') {
    throw new Error('Solo se admiten URIs otpauth://totp/.');
  }

  const secret = url.searchParams.get('secret');
  if (!secret) {
    throw new Error('La URI otpauth no lleva «secret».');
  }

  return {
    secret: normalizeBase32(secret),
    digits: parseDigits(url.searchParams.get('digits')),
    period: parsePeriod(url.searchParams.get('period')),
    algorithm: parseAlgorithm(url.searchParams.get('algorithm')),
  };
}

function parseDigits(raw: string | null): number {
  if (raw === null) {
    return DEFAULT_TOTP_DIGITS;
  }
  const digits = Number(raw);
  if (!Number.isInteger(digits) || digits < 6 || digits > 8) {
    throw new Error('«digits» debe ser 6, 7 u 8.');
  }

  return digits;
}

function parsePeriod(raw: string | null): number {
  if (raw === null) {
    return DEFAULT_TOTP_PERIOD;
  }
  const period = Number(raw);
  if (!Number.isInteger(period) || period < 1 || period > 300) {
    throw new Error('«period» debe ser un entero entre 1 y 300 segundos.');
  }

  return period;
}

function parseAlgorithm(raw: string | null): TotpAlgorithm {
  if (raw === null) {
    return DEFAULT_TOTP_ALGORITHM;
  }

  const value = raw.toUpperCase().replace(/^HMAC-?/, '');
  if (value !== 'SHA1' && value !== 'SHA256' && value !== 'SHA512') {
    throw new Error('«algorithm» debe ser SHA1, SHA256 o SHA512.');
  }

  return value;
}
