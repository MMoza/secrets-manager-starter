import type { Envelope } from '../../shared/models/auth.models';
import { base64ToBytes, bytesToBase64 } from './base64';

/**
 * Cifrado y descifrado de envelopes con AES-256-GCM vía Web Crypto
 * (ADR-005). Cada ciphertext se sella con su AAD {id, type, vaultId, v}
 * (ADR-012): mover un ciphertext a otro registro o campo rompe el
 * descifrado, que es justo la garantía que da el AAD.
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

/** IV de 96 bits por operación (ADR-005). */
const IV_BYTES = 12;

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
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    key,
    new TextEncoder().encode(plaintext),
  );

  return { v: 1, alg: 'A256GCM', iv: bytesToBase64(iv), ct: bytesToBase64(new Uint8Array(ct)) };
}

/**
 * Descifra un envelope. Cualquier fallo (clave equivocada, AAD que no
 * coincide, ciphertext alterado o base64 inválido) sale como CryptoError
 * para que la UI lo presente como «no se pudo descifrar».
 */
export async function decryptEnvelope(
  envelope: Envelope,
  key: CryptoKey,
  aad: Uint8Array<ArrayBuffer>,
): Promise<string> {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.iv), additionalData: aad },
      key,
      base64ToBytes(envelope.ct),
    );

    return new TextDecoder().decode(plain);
  } catch (error) {
    throw new CryptoError('No se pudo descifrar: la clave es incorrecta o los datos están alterados', {
      cause: error,
    });
  }
}
