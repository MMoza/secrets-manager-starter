import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { MockInstance } from 'vitest';
import { Auth } from '../auth/auth';
import { Verifier } from '../crypto/verifier';
import { sessionExpiryInterceptor } from './session-expiry-interceptor';

/**
 * Regresión del bug de arranque en blanco: inyectar dentro del
 * callback de catchError (fuera del injection context) lanzaba NG0203,
 * restore() rechazaba y provideAppInitializer abortaba el bootstrap.
 * Aquí se cubre que los inject() y la navegación se comportan bien en
 * los tres caminos del 401.
 */
describe('sessionExpiryInterceptor', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let auth: Auth;
  let navigate: MockInstance;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([sessionExpiryInterceptor])),
        provideHttpClientTesting(),
        { provide: Verifier, useValue: { derive: vi.fn().mockResolvedValue('verificador') } },
      ],
    });

    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
    auth = TestBed.inject(Auth);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  it('limpia el estado y redirige al perder una sesion viva', () => {
    auth.status.set('authenticated');
    let received: unknown = null;
    client.get('/api/vaults').subscribe({ error: (err) => (received = err) });

    http
      .expectOne('/api/vaults')
      .flush({ title: 'Unauthorized', status: 401 }, { status: 401, statusText: 'Unauthorized' });

    // El error repropagado debe seguir siendo HttpErrorResponse: si el
    // interceptor rompiera el context, restore() lo vería como error raro
    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(auth.status()).toBe('anonymous');
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('no navega en el 401 del login: el formulario gestiona su error', () => {
    auth.status.set('anonymous');
    let received: unknown = null;
    client.post('/api/auth/login', {}).subscribe({ error: (err) => (received = err) });

    http
      .expectOne('/api/auth/login')
      .flush({ title: 'Unauthorized', status: 401 }, { status: 401, statusText: 'Unauthorized' });

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(auth.status()).toBe('anonymous');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('el 401 del arranque sin sesion no navega: lo resuelve el guard', () => {
    // status 'loading' es el estado real durante provideAppInitializer
    let received: unknown = null;
    client.get('/api/auth/session').subscribe({ error: (err) => (received = err) });

    http
      .expectOne('/api/auth/session')
      .flush({ title: 'Unauthorized', status: 401 }, { status: 401, statusText: 'Unauthorized' });

    expect(received).toBeInstanceOf(HttpErrorResponse);
    expect(auth.status()).toBe('anonymous');
    expect(navigate).not.toHaveBeenCalled();
  });
});
