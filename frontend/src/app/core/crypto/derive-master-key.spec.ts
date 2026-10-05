import { bytesToBase64 } from './base64';
import { deriveMasterKey } from './derive-master-key';

/**
 * Ancla PHP ↔ JS de la ruta de cifrado (ADR-004/011): el comando demo
 * deriva la Master Key con sodium_crypto_pwhash (PHP) y el navegador
 * con hash-wasm. Si este test falla, el usuario no podría desenvolver
 * la Vault Key que genera el comando de desarrollo.
 * El mismo vector está en tests/Service/DevUserMaterialFactoryTest.php.
 */
describe('deriveMasterKey', () => {
  it('produce la Master Key Argon2id esperada por el backend', async () => {
    const masterKey = await deriveMasterKey({
      password: 'password',
      salt: 'ZW5jLWtkZi12ZWN0b3IxNg==',
      memory: 65536,
      time: 3,
      threads: 1,
    });

    expect(bytesToBase64(masterKey)).toBe('LHTQoZkqrjbXcwQ0sX/pnuaA4nLh3YwDJW0ECZjNrv0=');
  });
});
