import type { Envelope } from '../../shared/models/auth.models';
import { base64ToBytes } from './base64';
import { CryptoError, VAULT_KEY_AAD } from './envelope';

/**
 * Envoltura de la Vault Key (ADR-003/012): el servidor solo guarda los
 * bytes cifrados con la Master Key; desenvolverlos es 100% cliente.
 *
 * La clave resultante se importa como no extractable: ni la UI ni un
 * atacante con XSS que lea JS podrían leer los bytes de la Vault Key
 * desde el objeto, solo usarla para cifrar/descifrar.
 */
export async function unwrapVaultKey(wrapped: Envelope, masterKey: Uint8Array): Promise<CryptoKey> {
  try {
    const unwrapKey = await crypto.subtle.importKey('raw', toArrayBuffer(masterKey), 'AES-GCM', false, ['decrypt']);
    const rawVaultKey = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(wrapped.iv), additionalData: VAULT_KEY_AAD },
      unwrapKey,
      base64ToBytes(wrapped.ct),
    );

    return await crypto.subtle.importKey('raw', rawVaultKey, 'AES-GCM', false, ['encrypt', 'decrypt']);
  } catch (error) {
    throw new CryptoError('No se pudo desbloquear: la Master Password es incorrecta o el material está dañado', {
      cause: error,
    });
  }
}

/** La Web Crypto exige ArrayBuffer como base; TS 6 es estricto con las vistas. */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
