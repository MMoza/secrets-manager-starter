import { routes } from './app.routes';
import { authGuard } from './core/guards/auth-guard';
import { guestGuard } from './core/guards/guest-guard';

/**
 * Mapa de rutas de UX.md §26 / ADR-017 y ADR-018 tal y como lo usará
 * quien navega: todo lo autenticado bajo /app con authGuard y carga
 * perezosa, el público con guestGuard — landing `/` incluida — y las
 * rutas legacy de ADR-013 redirigidas al mapa nuevo.
 */
describe('app.routes', () => {
  const AUTHENTICATED = [
    'app',
    'app/vaults',
    'app/tools/password-generator',
    'app/tools/audit',
    'app/tools/backups',
    'app/security',
    'app/settings',
  ];

  it('cuelga todo lo autenticado de /app con authGuard y loadComponent', () => {
    for (const path of AUTHENTICATED) {
      const route = routes.find((item) => item.path === path);
      expect(route, `falta la ruta ${path}`).toBeDefined();
      expect(route?.canActivate).toEqual([authGuard]);
      expect(typeof route?.loadComponent).toBe('function');
    }
  });

  it('/login es público pero solo sin sesión', () => {
    const route = routes.find((item) => item.path === 'login');

    expect(route?.canActivate).toEqual([guestGuard]);
    expect(typeof route?.loadComponent).toBe('function');
  });

  it('/register es público pero solo sin sesión', () => {
    const route = routes.find((item) => item.path === 'register');

    expect(route?.canActivate).toEqual([guestGuard]);
    expect(typeof route?.loadComponent).toBe('function');
  });

  it('las rutas antiguas de ADR-013 redirigen al mapa nuevo', () => {
    expect(routes.find((item) => item.path === 'dashboard')?.redirectTo).toBe('app');
    expect(routes.find((item) => item.path === 'audit')?.redirectTo).toBe('app/tools/audit');
  });

  it('la landing vive en / con guestGuard y el wildcard apunta a ella', () => {
    const landing = routes.find((item) => item.path === '');

    expect(landing?.canActivate).toEqual([guestGuard]);
    expect(typeof landing?.loadComponent).toBe('function');
    expect(routes.find((item) => item.path === '**')?.redirectTo).toBe('');
  });

  it('el vault legacy redirige al contexto nuevo conservando el id', () => {
    const route = routes.find((item) => item.path === 'vault/:vaultId');

    expect(route?.redirectTo).toBe('app/vaults/:vaultId');
    expect(route?.canActivate).toBeUndefined();
  });
});
