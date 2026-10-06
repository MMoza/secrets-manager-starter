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

  // ── ADR-014: forma y versión antes de Web Crypto ─────────────────

  it('rechaza una versión desconocida con su mensaje propio (dispatch)', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('secreto', key, aad);

    // Si hubiera llegado a Web Crypto, el error sería el genérico de
    // «clave incorrecta o datos alterados»: el mensaje específico
    // demuestra que el guard cortó antes
    await expect(decryptEnvelope(untrusted(envelope, { v: 2 }), key, aad)).rejects.toThrow(
      'No se pudo descifrar: versión de formato no soportada (v2). Actualiza la aplicación.',
    );
    await expect(decryptEnvelope(untrusted(envelope, { v: 0 }), key, aad)).rejects.toThrow(
      'versión de formato no soportada (v0)',
    );
  });

  it('rechaza un algoritmo distinto de A256GCM', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('secreto', key, aad);

    await expect(decryptEnvelope(untrusted(envelope, { alg: 'A128GCM' }), key, aad)).rejects.toThrow(
      'No se pudo descifrar: algoritmo no soportado (A128GCM)',
    );
  });

  it('rechaza un IV que no tiene 96 bits', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('secreto', key, aad);

    await expect(decryptEnvelope({ ...envelope, iv: bytesToBase64(new Uint8Array(11)) }, key, aad)).rejects.toThrow(
      'No se pudo descifrar: IV de 11 bytes en vez de 12 — ¿datos alterados?',
    );
  });

  it('rechaza un ciphertext más corto que el tag GCM', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('secreto', key, aad);

    await expect(decryptEnvelope({ ...envelope, ct: bytesToBase64(new Uint8Array(8)) }, key, aad)).rejects.toThrow(
      'No se pudo descifrar: ciphertext más corto que el tag GCM — ¿datos alterados?',
    );
  });

  it('un base64 inválido sale como CryptoError, no como excepción suelta', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const envelope = await encryptEnvelope('secreto', key, aad);

    // atob lanza InvalidCharacterError: el guard lo traduce (ADR-014)
    await expect(decryptEnvelope({ ...envelope, iv: '@@@' }, key, aad)).rejects.toThrow(
      'No se pudo descifrar: el envelope no es base64 válido',
    );
  });

  it('la envoltura de la Vault Key también valida la forma con su verbo', async () => {
    const masterKey = crypto.getRandomValues(new Uint8Array(32));
    const wrapped = await wrap(crypto.getRandomValues(new Uint8Array(32)), await importKey(masterKey), VAULT_KEY_AAD);

    await expect(unwrapVaultKey(untrusted(wrapped, { v: 2 }), masterKey)).rejects.toThrow(
      'No se pudo desbloquear: versión de formato no soportada (v2). Actualiza la aplicación.',
    );
    await expect(unwrapVaultKey(untrusted(wrapped, { alg: 'HS256' }), masterKey)).rejects.toThrow(
      'No se pudo desbloquear: algoritmo no soportado (HS256)',
    );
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

  // ── ADR-014: batería de tests criptográficos ─────────────────────

  it('descifra el vector conocido AES-256-GCM del suite oficial WPT (KAT externo)', async () => {
    // Tercera referencia independiente además de los vectores PHP ↔ JS
    // y los de Argon2id: vector de web-platform-tests/wpt,
    // WebCryptoAPI/encrypt_decrypt (aes_gcm_96_iv_fixtures +
    // aes_common_fixtures), resultados generados con OpenSSL. Los
    // base64 se extrajeron por script desde los ficheros originales y
    // se verificaron con openssl_decrypt antes de incrustarlos.
    const envelope: Envelope = {
      v: 1,
      alg: 'A256GCM',
      iv: 'OpJzKqbqOb85huDH',
      ct:
        'v0inAXralNoP78qBYGzlnYqh6EdQvHY9S2l4yQ5mZvBvg7RTX0kCis04CYnj60lHyD72AN/RA/9xcD9nKZpNDZVZXk+EwXIoniE38oJtiEV8gpYoRdPgmtHzQTrm/R8VSGYS+ovm6wtsuIVstYq8vVtbc9hECeUemoR227frscXdOg1afsZKV6LiBzO4D9FRVoqpmgzOOrvksURBPkSNXfFpHe8UZt4x0RKi98jwevTMlEM6dqRf5kTyy4qRhAbgzuqDt4n5Agv+e+tGDojPTDkWJjHF23sr8b9A05iyjKUBvTRPuNU417YbG0bzZf8ybNJpDRbasO4kcfsS2orWwRV64H12hqGuglbplZchH1g/Wz/RkZ5tKrArF5cxZccjZZ6LxtvRfd3NY0WOpYtu3Lji7pWhr6unqkETnKbb51cU4jrShm6gsHb6SVbVdDVyGGUiuTvtLyfOQwxK7IIH+dnL9XoO5jXLfl2DMwIA56FvKn6teVCzO7qF7Py8lWPdtjcFJlOEK3vprtCMpU0Byi4Gt8/2fSVu4j2bwsaZawEIABd8EgSQ65JN3HuYctt/O34KT2rGCxtvC5sBiSZKA/jh3ctWBJQZWJC5JnKLMEpSrCRzwd/ckEVbBVM4ij81AEYL2UD68a+gJU5coGsm',
    };
    const katKey = await importKey(base64ToBytes('Z2k4I/sdWAc/kezpzDr5EOVTJhak0nsT63t02AALvzA='));
    const aad = base64ToBytes('VGhlcmUgYXJlIDcgZnVydGhlciBlZGl0b3JpYWwgbm90ZXMgaW4gdGhlIGRvY3VtZW50Lg==');

    expect(await decryptEnvelope(envelope, katKey, aad)).toBe(
      'This specification describes a JavaScript API for performing basic cryptographic operations in web applications, such as hashing, signature generation and verification, and encryption and decryption. Additionally, it describes an API for applications to generate and/or manage the keying material necessary to perform these operations. Uses for this API range from user or service authentication, document or code signing, and the confidentiality and integrity of communications.',
    );
  });

  it('dos cifrados del mismo texto no reutilizan IV', async () => {
    const aad = buildAad(SECRET_ID, 'title', VAULT_ID);
    const first = await encryptEnvelope('mismo texto', key, aad);
    const second = await encryptEnvelope('mismo texto', key, aad);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ct).not.toBe(second.ct);
    expect(await decryptEnvelope(first, key, aad)).toBe('mismo texto');
    expect(await decryptEnvelope(second, key, aad)).toBe('mismo texto');

    // El IV también está autenticado: intercambiarlo rompe el tag
    await expect(decryptEnvelope({ ...first, iv: second.iv }, key, aad)).rejects.toBeInstanceOf(CryptoError);
  });

  it('round-trip con Unicode, emoji y payload largo', async () => {
    const aad = buildAad(SECRET_ID, 'payload', VAULT_ID);
    const plaintext = 'Ñandú ✓🔐 çñáéíóú 中文 עברית\n' + 'x'.repeat(10_000);

    const envelope = await encryptEnvelope(plaintext, key, aad);

    expect(await decryptEnvelope(envelope, key, aad)).toBe(plaintext);
  });
});

async function importKey(raw: Uint8Array, usages: KeyUsage[] = ['encrypt', 'decrypt']): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw.slice().buffer as ArrayBuffer, 'AES-GCM', false, usages);
}

/**
 * Envelope entrante sin validar: el modelo tipa `v: 1` y
 * `alg: 'A256GCM'` por el contrato, pero el JSON que llega del
 * servidor no lo comprueba nadie — exactamente lo que valida
 * `assertEnvelopeShape` en runtime (ADR-014).
 */
function untrusted(envelope: Envelope, patch: { [K in keyof Envelope]?: unknown }): Envelope {
  return { ...envelope, ...patch } as unknown as Envelope;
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
