import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { KdfParams, RegisterRequest, SessionResponse } from '../../shared/models/auth.models';
import { Auth } from './auth';
import { Verifier } from '../crypto/verifier';
import { MasterKey } from '../crypto/master-key';

const AUTH_KDF: KdfParams = { salt: 'YXV0aC1zYWx0', memory: 65536, time: 3, threads: 1 };

const SESSION: SessionResponse = {
  email: 'demo@example.com',
  encKdf: { salt: 'ZW5jLXNhbHQ=', memory: 65536, time: 3, threads: 1 },
  wrappedVaultKey: { v: 1, alg: 'A256GCM', iv: 'aXZlci1pbg==', ct: 'Y2lwaGVydGV4dA==' },
};

describe('Auth', () => {
  let http: HttpTestingController;
  let auth: Auth;
  let derive: ReturnType<typeof vi.fn>;
  let masterDerive: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    derive = vi.fn().mockResolvedValue('verificador-base64');
    masterDerive = vi.fn().mockResolvedValue(new Uint8Array(32).fill(7));

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Verifier, useValue: { derive } },
        { provide: MasterKey, useValue: { derive: masterDerive } },
      ],
    });

    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(Auth);
  });

  afterEach(() => http.verify());

  it('restore autentica cuando la sesion sigue viva', async () => {
    const pending = auth.restore();
    http.expectOne('/api/auth/session').flush(SESSION);
    await pending;

    expect(auth.status()).toBe('authenticated');
    expect(auth.email()).toBe('demo@example.com');
  });

  it('restore deja el estado en anonimo con 401', async () => {
    const pending = auth.restore();
    http
      .expectOne('/api/auth/session')
      .flush({ title: 'Unauthorized', status: 401 }, { status: 401, statusText: 'Unauthorized' });
    await pending;

    expect(auth.status()).toBe('anonymous');
    expect(auth.session()).toBeNull();
  });

  it('login deriva el verificador con los params de prelogin y crea la sesion', async () => {
    const pending = auth.login('demo@example.com', 'master-password');

    const prelogin = http.expectOne('/api/auth/prelogin');
    expect(prelogin.request.body).toEqual({ email: 'demo@example.com' });
    prelogin.flush({ authKdf: AUTH_KDF });

    const login = await vi.waitFor(() => http.expectOne('/api/auth/login'));
    expect(derive).toHaveBeenCalledWith('master-password', AUTH_KDF);
    expect(login.request.body).toEqual({
      email: 'demo@example.com',
      verifier: 'verificador-base64',
    });

    login.flush(SESSION);
    await pending;

    expect(auth.status()).toBe('authenticated');
    expect(auth.email()).toBe('demo@example.com');
  });

  it('propaga el 401 del login sin abrir sesion', async () => {
    const pending = auth.login('demo@example.com', 'clave-mala');

    http.expectOne('/api/auth/prelogin').flush({ authKdf: AUTH_KDF });

    const login = await vi.waitFor(() => http.expectOne('/api/auth/login'));
    login.flush(
      { title: 'Unauthorized', status: 401 },
      { status: 401, statusText: 'Unauthorized' },
    );

    await expect(pending).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(auth.status()).toBe('anonymous');
  });

  it('register genera el material en cliente, lo envía y entra con login', async () => {
    const pending = auth.register('nuevo@example.com', 'master-password');

    const register = await vi.waitFor(() => http.expectOne('/api/auth/register'));
    const body = register.request.body as RegisterRequest;
    expect(body.email).toBe('nuevo@example.com');
    // Dos rutas de derivación: el salt nunca se comparte (ADR-004)
    expect(body.authKdf.salt).not.toBe(body.encKdf.salt);
    expect(body.authKdf).toMatchObject({ memory: 65536, time: 3, threads: 1 });
    expect(body.encKdf).toMatchObject({ memory: 65536, time: 3, threads: 1 });
    expect(body.verifier).toBe('verificador-base64');
    expect(derive).toHaveBeenCalledWith('master-password', body.authKdf);
    expect(masterDerive).toHaveBeenCalledWith('master-password', body.encKdf);
    expect(body.wrappedVaultKey).toMatchObject({ v: 1, alg: 'A256GCM' });

    register.flush(null, { status: 201, statusText: 'Created' });

    // openapi: «Cuenta creada. El cliente debe hacer login después.»
    const prelogin = await vi.waitFor(() => http.expectOne('/api/auth/prelogin'));
    prelogin.flush({ authKdf: body.authKdf });
    const login = await vi.waitFor(() => http.expectOne('/api/auth/login'));
    login.flush(SESSION);
    await pending;

    expect(auth.status()).toBe('authenticated');
    expect(auth.email()).toBe('demo@example.com');
  });

  it('propaga el conflicto de un email ya registrado sin abrir sesión', async () => {
    const pending = auth.register('ocupado@example.com', 'master-password');

    const register = await vi.waitFor(() => http.expectOne('/api/auth/register'));
    register.flush({ title: 'Conflict', status: 409 }, { status: 409, statusText: 'Conflict' });

    await expect(pending).rejects.toBeInstanceOf(HttpErrorResponse);
    expect(auth.status()).toBe('anonymous');
  });

  it('logout cierra la sesion en servidor y limpia el estado', async () => {
    const restore = auth.restore();
    http.expectOne('/api/auth/session').flush(SESSION);
    await restore;

    const pending = auth.logout();
    const logout = http.expectOne('/api/auth/logout');
    expect(logout.request.method).toBe('POST');
    logout.flush(null, { status: 204, statusText: 'No Content' });
    await pending;

    expect(auth.status()).toBe('anonymous');
    expect(auth.session()).toBeNull();
  });
});
