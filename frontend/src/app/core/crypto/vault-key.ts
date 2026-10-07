import type { Envelope } from '../../shared/models/auth.models';
import { assertEnvelopeShape, CryptoError, encryptEnvelopeBytes, VAULT_KEY_AAD } from './envelope';

/**
 * Envoltura de la Vault Key de una cuenta nueva (ADR-003/012, ADR-018.3):
 * 32 bytes aleatorios sellados con la Master Key recién derivada y el
 * AAD fijo de la envoltura — el reverso exacto de unwrapVaultKey, que es
 * quien la abrirá en cada login.
 */
export async function wrapVaultKey(
  vaultKey: Uint8Array<ArrayBuffer>,
  masterKey: Uint8Array,
): Promise<Envelope> {
  try {
    const wrapKey = await crypto.subtle.importKey(
      'raw',
      toArrayBuffer(masterKey),
      'AES-GCM',
      false,
      ['encrypt'],
    );

    return await encryptEnvelopeBytes(vaultKey, wrapKey, VAULT_KEY_AAD);
  } catch (error) {
    throw new CryptoError('No se pudo envolver la Vault Key', { cause: error });
  }
}

/**
 * Envoltura de la Vault Key (ADR-003/012): el servidor solo guarda los
 * bytes cifrados con la Master Key; desenvolverlos es 100% cliente.
 *
 * La clave resultante se importa como no extractable: ni la UI ni un
 * atacante con XSS que lea JS podrían leer los bytes de la Vault Key
 * desde el objeto, solo usarla para cifrar/descifrar. La forma del
 * envelope se valida antes de Web Crypto como en el resto (ADR-014).
 */
export async function unwrapVaultKey(wrapped: Envelope, masterKey: Uint8Array): Promise<CryptoKey> {
  const { iv, ct } = assertEnvelopeShape(wrapped, 'desbloquear');

  try {
    const unwrapKey = await crypto.subtle.importKey(
      'raw',
      toArrayBuffer(masterKey),
      'AES-GCM',
      false,
      ['decrypt'],
    );
    const rawVaultKey = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: VAULT_KEY_AAD },
      unwrapKey,
      ct,
    );

    return await crypto.subtle.importKey('raw', rawVaultKey, 'AES-GCM', false, [
      'encrypt',
      'decrypt',
    ]);
  } catch (error) {
    throw new CryptoError(
      'No se pudo desbloquear: la Master Password es incorrecta o el material está dañado',
      {
        cause: error,
      },
    );
  }
}

/** La Web Crypto exige ArrayBuffer como base; TS 6 es estricto con las vistas. */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
