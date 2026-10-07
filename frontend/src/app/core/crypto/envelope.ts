import type { Envelope } from '../../shared/models/auth.models';
import { base64ToBytes, bytesToBase64 } from './base64';

/**
 * Cifrado y descifrado de envelopes con AES-256-GCM vía Web Crypto
 * (ADR-005). Cada ciphertext se sella con su AAD {id, type, vaultId, v}
 * (ADR-012): mover un ciphertext a otro registro o campo rompe el
 * descifrado, que es justo la garantía que da el AAD.
 *
 * ADR-014 — antes de invocar Web Crypto se comprueba la forma y la
 * versión del envelope: una versión desconocida nunca se intenta
 * descifrar (dispatch de versiones) y cada violación tiene su propio
 * CryptoError en vez del genérico.
 */

/** Error tipado de descifrado: la UI lo distingue de un fallo HTTP. */
export class CryptoError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'CryptoError';
  }
}

/** Rol del campo dentro del registro: es el `type` del AAD (ADR-012). */
export type AadRole = 'vault_name' | 'folder_name' | 'title' | 'payload';

/** Versión del formato que escribe este cliente (DOMAIN regla 5). */
export const ENVELOPE_VERSION = 1;

/** Algoritmo del v1: AES-256-GCM (ADR-005). */
const ALG = 'A256GCM';

/** IV de 96 bits por operación (ADR-005). */
const IV_BYTES = 12;

/** Tag GCM de 128 bits: el ciphertext nunca puede ser más corto. */
const TAG_BYTES = 16;

/**
 * AAD de contenido: JSON con el orden de claves fijo id, type, vaultId, v.
 * El mismo orden debe producirlo PHP en el comando demo (ADR-012, regla 4).
 */
export function buildAad(id: string, type: AadRole, vaultId: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(JSON.stringify({ id, type, vaultId, v: 1 }));
}

/**
 * AAD de la envoltura de la Vault Key: {type, v}. Es material de cuenta,
 * sin registro al que atarlo; la ligadura por usuario ya la da el salt
 * exclusivo de la ruta de cifrado (ADR-012).
 */
export const VAULT_KEY_AAD: Uint8Array<ArrayBuffer> = new TextEncoder().encode(
  JSON.stringify({ type: 'vault_key', v: 1 }),
);

/** Cifra texto plano en un envelope versionado {v, alg, iv, ct}. */
export async function encryptEnvelope(
  plaintext: string,
  key: CryptoKey,
  aad: Uint8Array<ArrayBuffer>,
): Promise<Envelope> {
  return encryptEnvelopeBytes(new TextEncoder().encode(plaintext), key, aad);
}

/**
 * Igual que encryptEnvelope pero con bytes crudos: la Vault Key no es
 * texto, son32 bytes que Web Crypto importa tal cual como clave
 * (ADR-003/012) — el registro envuelve así y unwrapVaultKey los lee.
 */
export async function encryptEnvelopeBytes(
  plaintext: Uint8Array<ArrayBuffer>,
  key: CryptoKey,
  aad: Uint8Array<ArrayBuffer>,
): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    plaintext,
  );

  return {
    v: ENVELOPE_VERSION,
    alg: ALG,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ct)),
  };
}

/**
 * ADR-014 — validación de forma y versión antes de invocar Web Crypto:
 * dispatch de versión (solo se intenta descifrar la que se entiende),
 * algoritmo, iv de exactamente 12 bytes y ct con su tag. Devuelve los
 * bytes ya decodificados para no decodificarlos dos veces.
 *
 * `action` pone el prefijo del error: descifrar es el camino de los
 * contenidos, desbloquear el de la envoltura de la Vault Key.
 */
export function assertEnvelopeShape(
  envelope: Envelope,
  action: 'descifrar' | 'desbloquear',
): { iv: Uint8Array<ArrayBuffer>; ct: Uint8Array<ArrayBuffer> } {
  if (envelope.v !== ENVELOPE_VERSION) {
    throw new CryptoError(
      `No se pudo ${action}: versión de formato no soportada (v${envelope.v}). Actualiza la aplicación.`,
    );
  }
  if (envelope.alg !== ALG) {
    throw new CryptoError(`No se pudo ${action}: algoritmo no soportado (${envelope.alg})`);
  }

  let iv: Uint8Array<ArrayBuffer>;
  let ct: Uint8Array<ArrayBuffer>;
  try {
    iv = base64ToBytes(envelope.iv);
    ct = base64ToBytes(envelope.ct);
  } catch (error) {
    throw new CryptoError(`No se pudo ${action}: el envelope no es base64 válido`, {
      cause: error,
    });
  }

  if (iv.byteLength !== IV_BYTES) {
    throw new CryptoError(
      `No se pudo ${action}: IV de ${iv.byteLength} bytes en vez de 12 — ¿datos alterados?`,
    );
  }
  if (ct.byteLength < TAG_BYTES) {
    throw new CryptoError(
      `No se pudo ${action}: ciphertext más corto que el tag GCM — ¿datos alterados?`,
    );
  }

  return { iv, ct };
}

/**
 * Descifra un envelope con la forma ya validada (ADR-014). El resto de
 * fallos — clave equivocada, AAD que no coincide, ciphertext alterado —
 * sale como CryptoError genérico para que la UI lo presente como
 * «no se pudo descifrar».
 */
export async function decryptEnvelope(
  envelope: Envelope,
  key: CryptoKey,
  aad: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const { iv, ct } = assertEnvelopeShape(envelope, 'descifrar');

  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      key,
      ct,
    );

    return new TextDecoder().decode(plain);
  } catch (error) {
    throw new CryptoError(
      'No se pudo descifrar: la clave es incorrecta o los datos están alterados',
      {
        cause: error,
      },
    );
  }
}
