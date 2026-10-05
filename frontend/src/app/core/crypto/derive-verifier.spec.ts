import { deriveVerifier } from './derive-verifier';

/**
 * Ancla PHP ↔ JS: el backend deriva el verificador con
 * sodium_crypto_pwhash (Argon2id, p=1) y el cliente con hash-wasm. Si
 * este test falla, el login real contra la API dejaría de cuadrar.
 * El mismo vector está en tests/Service/DevUserMaterialFactoryTest.php.
 */
describe('deriveVerifier', () => {
  it('produce el verificador Argon2id esperado por el servidor', async () => {
    const verifier = await deriveVerifier({
      password: 'password',
      salt: 'MDEyMzQ1Njc4OWFiY2RlZg==',
      memory: 65536,
      time: 3,
      threads: 1,
    });

    expect(verifier).toBe('2vFngNy3PoYhRil/oXuBuGtIDzPAtn2u8PLHyAnFeXs=');
  });
});
