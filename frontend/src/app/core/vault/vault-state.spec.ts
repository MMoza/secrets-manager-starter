import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Envelope, SessionResponse } from '../../shared/models/auth.models';
import type { CreateSecretRequest, Secret, Vault } from '../../shared/models/vault.models';
import { Auth } from '../auth/auth';
import { bytesToBase64 } from '../crypto/base64';
import { CryptoError, VAULT_KEY_AAD, buildAad, decryptEnvelope, encryptEnvelope } from '../crypto/envelope';
import { MasterKey } from '../crypto/master-key';
import { VaultState } from './vault-state';

/**
 * VaultState con la API real (HttpTestingController) y el worker de
 * Argon2id mockeado, igual que auth.spec: aquí se cubre el unlock con
 * cripto real, el sellado AAD de cada operación y el limpiado al
 * bloquear. Las peticiones salen tras awaits de crypto, así que se
 * esperan con nextRequest en vez de un expectOne síncrono.
 */
describe('VaultState', () => {
  const VAULT_ID = '11111111-2222-4333-8444-555555555555';
  const STAMP = '2026-10-06T10:00:00+00:00';
  const NO_CONTENT = { status: 204, statusText: 'No Content' };

  let http: HttpTestingController;
  let state: VaultState;
  let derive: ReturnType<typeof vi.fn>;
  let authStatus: ReturnType<typeof signal<'authenticated' | 'anonymous'>>;
  let masterKeyBytes: Uint8Array;
  let vaultKeyBytes: Uint8Array;
  let vaultKey: CryptoKey;
  let session: SessionResponse;

  beforeEach(async () => {
    masterKeyBytes = crypto.getRandomValues(new Uint8Array(32));
    vaultKeyBytes = crypto.getRandomValues(new Uint8Array(32));
    vaultKey = await importAes(vaultKeyBytes);
    session = {
      email: 'demo@example.com',
      encKdf: { salt: bytesToBase64(crypto.getRandomValues(new Uint8Array(16))), memory: 65536, time: 3, threads: 1 },
      wrappedVaultKey: await wrapVaultKey(vaultKeyBytes, masterKeyBytes),
    };

    derive = vi.fn().mockResolvedValue(masterKeyBytes);
    authStatus = signal<'authenticated' | 'anonymous'>('authenticated');

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MasterKey, useValue: { derive } },
        { provide: Auth, useValue: { status: authStatus, session: () => session } },
      ],
    });

    http = TestBed.inject(HttpTestingController);
    state = TestBed.inject(VaultState);
  });

  afterEach(() => http.verify());

  it('unlock desenvuelve la Vault Key y deja el listado descifrado', async () => {
    const encryptedName = await encryptEnvelope('Trabajo', vaultKey, buildAad(VAULT_ID, 'vault_name', VAULT_ID));

    const pending = state.unlock('master-password');
    (await nextRequest('/api/vaults')).flush([vaultFixture(encryptedName)]);
    await pending;

    expect(derive).toHaveBeenCalledWith('master-password', session.encKdf);
    expect(state.status()).toBe('unlocked');
    expect(state.vaults()).toEqual([{ id: VAULT_ID, name: 'Trabajo', createdAt: STAMP, updatedAt: STAMP }]);
  });

  it('unlock con una Master Key equivocada no desbloquea ni pide listados', async () => {
    derive.mockResolvedValue(crypto.getRandomValues(new Uint8Array(32)));

    await expect(state.unlock('password-malo')).rejects.toBeInstanceOf(CryptoError);

    expect(state.status()).toBe('locked');
    expect(state.vaults()).toEqual([]);
    http.expectNone('/api/vaults');
  });

  it('crear secreto envía envelopes sellados con el AAD de su registro', async () => {
    await unlockWithVault('Trabajo');
    const draft = {
      title: 'GitHub',
      type: 'password',
      favorite: false,
      folderId: null,
      payload: { username: 'ana', password: 's3cret', notes: '2FA activado' },
    } as const;

    const pending = state.createSecret(VAULT_ID, draft);
    const req = await nextRequest('/api/secrets');
    expect(req.request.method).toBe('POST');
    const body = req.request.body as CreateSecretRequest;

    expect(body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await decryptEnvelope(body.encryptedTitle, vaultKey, buildAad(body.id, 'title', VAULT_ID))).toBe('GitHub');
    expect(await decryptEnvelope(body.encryptedPayload, vaultKey, buildAad(body.id, 'payload', VAULT_ID))).toBe(
      JSON.stringify(draft.payload),
    );
    // El título no se puede leer sellado a otro registro (ADR-012)
    await expect(
      decryptEnvelope(body.encryptedTitle, vaultKey, buildAad('otro-id', 'title', VAULT_ID)),
    ).rejects.toBeInstanceOf(CryptoError);

    const secret = secretFixture(body);
    req.flush(secret);
    (await nextRequest(`/api/secrets?vaultId=${VAULT_ID}`)).flush([secret]);
    await pending;

    expect(state.secrets()).toHaveLength(1);
    expect(state.secrets()[0].title).toBe('GitHub');
    expect(state.secrets()[0].payload.password).toBe('s3cret');
  });

  it('lock limpia la clave y los datos descifrados', async () => {
    await unlockWithVault('Trabajo');

    state.lock();

    expect(state.status()).toBe('locked');
    expect(state.vaults()).toEqual([]);
    expect(state.activeVault()).toBeNull();
    expect(state.folders()).toEqual([]);
    expect(state.secrets()).toEqual([]);

    // Sin clave viva, ninguna operación llega a tocar la red
    await expect(state.createVault('Personal')).rejects.toBeInstanceOf(CryptoError);
    http.expectNone('/api/vaults');
  });

  it('la pérdida de sesión bloquea el vault automáticamente', async () => {
    await unlockWithVault('Trabajo');

    authStatus.set('anonymous');
    TestBed.flushEffects();

    expect(state.status()).toBe('locked');
    expect(state.vaults()).toEqual([]);
  });

  it('crear y borrar carpeta refresca listas con el nombre descifrado', async () => {
    await unlockWithVault('Trabajo');

    const creating = state.createFolder(VAULT_ID, 'Bóveda');
    const createReq = await nextRequest('/api/folders');
    expect(createReq.request.method).toBe('POST');
    const folderBody = createReq.request.body as { id: string; encryptedName: Envelope };
    expect(
      await decryptEnvelope(folderBody.encryptedName, vaultKey, buildAad(folderBody.id, 'folder_name', VAULT_ID)),
    ).toBe('Bóveda');

    const folder = {
      id: folderBody.id,
      vaultId: VAULT_ID,
      encryptedName: folderBody.encryptedName,
      createdAt: STAMP,
      updatedAt: STAMP,
    };
    createReq.flush(folder);
    (await nextRequest(`/api/folders?vaultId=${VAULT_ID}`)).flush([folder]);
    await creating;
    expect(state.folders()[0].name).toBe('Bóveda');

    // Borrar devuelve los secretos a la raíz: ambas listas se refrescan
    const deleting = state.deleteFolder(folder.id);
    (await nextRequest(`/api/folders/${folder.id}`)).flush(null, NO_CONTENT);
    (await nextRequest(`/api/folders?vaultId=${VAULT_ID}`)).flush([]);
    const rootSecret = secretFixture({
      id: '22222222-3333-4444-8555-666666666666',
      vaultId: VAULT_ID,
      folderId: null,
      type: 'password',
      favorite: false,
      encryptedTitle: await encryptEnvelope(
        'Raíz',
        vaultKey,
        buildAad('22222222-3333-4444-8555-666666666666', 'title', VAULT_ID),
      ),
      encryptedPayload: await encryptEnvelope(
        JSON.stringify({ notes: '' }),
        vaultKey,
        buildAad('22222222-3333-4444-8555-666666666666', 'payload', VAULT_ID),
      ),
    });
    (await nextRequest(`/api/secrets?vaultId=${VAULT_ID}`)).flush([rootSecret]);
    await deleting;

    expect(state.folders()).toEqual([]);
    expect(state.secrets()).toHaveLength(1);
    expect(state.secrets()[0].folderId).toBeNull();
  });

  /** Espera a que la operación emita la petición (van tras awaits de crypto). */
  async function nextRequest(url: string): Promise<TestRequest> {
    let matched: TestRequest | undefined;
    await vi.waitFor(() => {
      [matched] = http.match(url);
      if (!matched) {
        throw new Error(`petición aún no emitida: ${url}`);
      }
    });
    return matched as TestRequest;
  }

  /** Unlock completo con un vault cifrado ya en el listado. */
  async function unlockWithVault(name: string): Promise<void> {
    const encryptedName = await encryptEnvelope(name, vaultKey, buildAad(VAULT_ID, 'vault_name', VAULT_ID));
    const pending = state.unlock('master-password');
    (await nextRequest('/api/vaults')).flush([vaultFixture(encryptedName)]);
    await pending;
  }

  function vaultFixture(encryptedName: Envelope): Vault {
    return { id: VAULT_ID, encryptedName, createdAt: STAMP, updatedAt: STAMP };
  }

  function secretFixture(body: CreateSecretRequest): Secret {
    return { ...body, createdAt: STAMP, updatedAt: STAMP };
  }
});

async function importAes(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw.slice().buffer as ArrayBuffer, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

/** Envuelve la Vault Key como hace el backend (misma fórmula, ADR-012). */
async function wrapVaultKey(rawVaultKey: Uint8Array, masterKey: Uint8Array): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: VAULT_KEY_AAD },
    await importAes(masterKey),
    rawVaultKey.slice().buffer as ArrayBuffer,
  );

  return { v: 1, alg: 'A256GCM', iv: bytesToBase64(iv), ct: bytesToBase64(new Uint8Array(ct)) };
}
