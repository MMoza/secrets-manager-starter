import { base64ToBytes } from './base64';
import { buildAad, CryptoError, decryptEnvelope, encryptEnvelope } from './envelope';
import { unwrapVaultKey, wrapVaultKey } from './vault-key';

/**
 * ADR-003/012 — la envoltura de la Vault Key en los dos sentidos: el
 * registro envuelve 32 bytes crudos con el AAD fijo y el login
 * desenvuelve con el mismo AAD. La clave se comprueba por lo que hace
 * (es no extractable) y una Master Key equivocada nunca abre.
 */
describe('envoltura de la Vault Key', () => {
  const VAULT_ID = '11111111-2222-4333-8444-555555555555';
  const SECRET_ID = '99999999-8888-4777-8666-555555555555';

  const master = randomBytes();
  const vaultKey = randomBytes();

  it('wrap → unwrap devuelve una clave que abre lo que abría la original', async () => {
    const wrapped = await wrapVaultKey(vaultKey, master);

    expect(wrapped).toMatchObject({ v: 1, alg: 'A256GCM' });
    expect(base64ToBytes(wrapped.iv)).toHaveLength(12);
    // 32 bytes de clave + tag GCM de 16 (openapi: el tag va appendado)
    expect(base64ToBytes(wrapped.ct)).toHaveLength(48);

    const unwrapped = await unwrapVaultKey(wrapped, master);
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const original = await crypto.subtle.importKey('raw', vaultKey, 'AES-GCM', false, ['encrypt']);
    const envelope = await encryptEnvelope('Contraseña ✓ 123', original, aad);

    expect(await decryptEnvelope(envelope, unwrapped, aad)).toBe('Contraseña ✓ 123');
  });

  it('una Master Key distinta no desenvuelve', async () => {
    const wrapped = await wrapVaultKey(vaultKey, master);

    await expect(unwrapVaultKey(wrapped, randomBytes())).rejects.toBeInstanceOf(CryptoError);
  });

  it('una Master Key de otra longitud revienta ya en el wrap', async () => {
    await expect(wrapVaultKey(vaultKey, new Uint8Array(8))).rejects.toBeInstanceOf(CryptoError);
  });

  function randomBytes(): Uint8Array<ArrayBuffer> {
    return crypto.getRandomValues(new Uint8Array(32));
  }
});
