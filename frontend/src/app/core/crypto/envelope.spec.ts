import type { Envelope } from '../../shared/models/auth.models';
import { base64ToBytes, bytesToBase64 } from './base64';
import { CryptoError, buildAad, decryptEnvelope, encryptEnvelope, VAULT_KEY_AAD } from './envelope';
import { unwrapVaultKey } from './vault-key';

/**
 * ADR-005/012 — AES-256-GCM con Web Crypto: round-trip y, sobre todo,
 * que el AAD sella cada ciphertext a su registro/campo (si el AAD no
 * coincide, el descifrado debe fallar).
 */
describe('envelopes AES-256-GCM', () => {
  const VAULT_ID = '11111111-2222-4333-8444-555555555555';
  const SECRET_ID = '99999999-8888-4777-8666-555555555555';

  let key: CryptoKey;

  beforeEach(async () => {
    key = await importKey(crypto.getRandomValues(new Uint8Array(32)));
  });

  it('cifra y descifra con el mismo AAD y tiene la forma del contrato', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('Contraseña ✓ 123', key, aad);

    expect(envelope).toMatchObject({ v: 1, alg: 'A256GCM' });
    expect(base64ToBytes(envelope.iv)).toHaveLength(12);
    expect(await decryptEnvelope(envelope, key, aad)).toBe('Contraseña ✓ 123');
  });

  it('el AAD sella el ciphertext a su id, rol y vault', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('secreto', key, aad);

    // Otro vault, otro registro o el rol equivocado: el AAD no cuadra
    await expect(decryptEnvelope(envelope, key, buildAad(SECRET_ID, 'title', 'other-vault'))).rejects.toBeInstanceOf(
      CryptoError,
    );
    await expect(decryptEnvelope(envelope, key, buildAad('other-secret', 'title', VAULT_ID))).rejects.toBeInstanceOf(
      CryptoError,
    );
    await expect(decryptEnvelope(envelope, key, buildAad(SECRET_ID, 'payload', VAULT_ID))).rejects.toBeInstanceOf(
      CryptoError,
    );
  });

  it('un bit alterado del ciphertext rompe el descifrado (GCM)', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('secreto', key, aad);
    const ct = base64ToBytes(envelope.ct);
    ct[0] ^= 0xff;
    const tampered: Envelope = { ...envelope, ct: bytesToBase64(ct) };

    await expect(decryptEnvelope(tampered, key, aad)).rejects.toBeInstanceOf(CryptoError);
  });

  it('la envoltura de la Vault Key se desenvuelve con su AAD y falla con otro', async () => {
    const masterKey = crypto.getRandomValues(new Uint8Array(32));
    const vaultKey = crypto.getRandomValues(new Uint8Array(32));
    const wrapped = await wrap(vaultKey, await importKey(masterKey), VAULT_KEY_AAD);

    const unwrapped = await unwrapVaultKey(wrapped, masterKey);

    // La clave no extractable se valida por lo que hace: cifra y el
    // original la descifra (misma clave binaria por ambos caminos)
    const probe = await encryptEnvelope('prueba', unwrapped, VAULT_KEY_AAD);
    const original = await importKey(vaultKey, ['decrypt']);
    expect(await decryptEnvelope(probe, original, VAULT_KEY_AAD)).toBe('prueba');

    // Un wrap sellado con otro AAD no se desenvuelve
    const foreignAad = new TextEncoder().encode(JSON.stringify({ type: 'vault_key', v: 2 }));
    const foreign = await wrap(vaultKey, await importKey(masterKey), foreignAad);
    await expect(unwrapVaultKey(foreign, masterKey)).rejects.toBeInstanceOf(CryptoError);
  });

  it('una Master Key distinta no desenvuelve la envoltura', async () => {
    const vaultKey = crypto.getRandomValues(new Uint8Array(32));
    const wrapped = await wrap(vaultKey, await importKey(crypto.getRandomValues(new Uint8Array(32))), VAULT_KEY_AAD);

    await expect(unwrapVaultKey(wrapped, crypto.getRandomValues(new Uint8Array(32)))).rejects.toBeInstanceOf(
      CryptoError,
    );
  });

  it('los AAD son byte a byte los mismos literales que los del backend', () => {
    const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

    expect(decode(VAULT_KEY_AAD)).toBe('{"type":"vault_key","v":1}');
    expect(decode(buildAad('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', 'title', VAULT_ID))).toBe(
      '{"id":"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee","type":"title","vaultId":"11111111-2222-4333-8444-555555555555","v":1}',
    );
  });

  it('descifra el envelope estático producido por PHP (interoperabilidad)', async () => {
    // Vector sellado con DevUserMaterialFactory::seal (clave e iv fijos)
    // y anclado en tests/Service/DevUserMaterialFactoryTest.php: si aquí
    // descifra, el tag appendado de openssl y el AAD del backend
    // cuadran con lo que espera Web Crypto — el sentido en el que el
    // comando demo carga datos que la SPA debe leer.
    const key = await importKey(base64ToBytes('AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8='));
    const envelope: Envelope = { v: 1, alg: 'A256GCM', iv: 'AAECAwQFBgcICQoL', ct: 'EWe1b6qX4nLjNfL53plYPcuGZbJkMQzZZcJ5qGYeS/MNRjeNF8iq' };
    const aad = buildAad('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', 'title', VAULT_ID);

    expect(await decryptEnvelope(envelope, key, aad)).toBe('Vector interop PHP↔JS');
  });
});

async function importKey(raw: Uint8Array, usages: KeyUsage[] = ['encrypt', 'decrypt']): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw.slice().buffer as ArrayBuffer, 'AES-GCM', false, usages);
}

/** Envuelve bytes de Vault Key como hace el backend (misma fórmula, ADR-012). */
async function wrap(rawVaultKey: Uint8Array, masterKey: CryptoKey, aad: Uint8Array<ArrayBuffer>): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad },
    masterKey,
    rawVaultKey.slice().buffer as ArrayBuffer,
  );

  return { v: 1, alg: 'A256GCM', iv: bytesToBase64(iv), ct: bytesToBase64(new Uint8Array(ct)) };
}
