import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, CanActivateFn, RouterStateSnapshot } from '@angular/router';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { Auth } from '../auth/auth';
import { authGuard } from './auth-guard';
import { guestGuard } from './guest-guard';

type Status = 'loading' | 'authenticated' | 'anonymous';

/** Stub de Auth con el estado que cada test quiera simular. */
function authStub(status: Status) {
  return { provide: Auth, useValue: { status: () => status } };
}

const runGuard = (guard: CanActivateFn) =>
  TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );

describe('guards de sesion', () => {
  afterEach(() => TestBed.resetTestingModule());

  describe('authGuard', () => {
    const setup = (status: Status) =>
      TestBed.configureTestingModule({
        providers: [provideRouter([]), authStub(status)],
      });

    it('permite el paso con sesion abierta', () => {
      setup('authenticated');

      expect(runGuard(authGuard)).toBe(true);
    });

    it('redirige a /login sin sesion', () => {
      setup('anonymous');

      const result = runGuard(authGuard);
      expect(result).toBeInstanceOf(UrlTree);
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
    });
  });

  describe('guestGuard', () => {
    const setup = (status: Status) =>
      TestBed.configureTestingModule({
        providers: [provideRouter([]), authStub(status)],
      });

    it('permite entrar a /login sin sesion', () => {
      setup('anonymous');

      expect(runGuard(guestGuard)).toBe(true);
    });

    it('redirige al resumen /app si ya hay sesion', () => {
      setup('authenticated');

      const result = runGuard(guestGuard);
      expect(result).toBeInstanceOf(UrlTree);
      expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/app');
    });
  });
});
