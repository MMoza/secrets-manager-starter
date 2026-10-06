import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { guestGuard } from './core/guards/guest-guard';

/**
 * Mapa de rutas de UX.md / ADR-017: todo lo autenticado vive bajo
 * `/app` con `authGuard`, las páginas públicas con `guestGuard`, y
 * cada feature se descarga al entrar (loadComponent). Las rutas
 * antiguas de ADR-013 redirigen al mapa nuevo; el wildcard manda a
 * /app, que a su vez manda a /login si no hay sesión.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'app',
    pathMatch: 'full',
    canActivate: [authGuard],
    loadComponent: () => import('./features/overview/overview').then((m) => m.Overview),
  },
  {
    path: 'app/vaults',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/vault/vaults-list/vaults-list').then((m) => m.VaultsList),
  },
  {
    path: 'app/tools/password-generator',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/tools/password-generator/password-generator').then(
        (m) => m.PasswordGenerator,
      ),
  },
  {
    path: 'app/tools/audit',
    canActivate: [authGuard],
    loadComponent: () => import('./features/audit/audit').then((m) => m.Audit),
  },
  {
    path: 'app/tools/backups',
    canActivate: [authGuard],
    loadComponent: () => import('./features/tools/backups/backups').then((m) => m.Backups),
  },
  {
    path: 'app/security',
    canActivate: [authGuard],
    loadComponent: () => import('./features/security/security').then((m) => m.Security),
  },
  {
    path: 'app/settings',
    canActivate: [authGuard],
    loadComponent: () => import('./features/settings/settings').then((m) => m.Settings),
  },
  // Rutas legacy de ADR-013 → mapa nuevo (UX §26)
  { path: 'dashboard', redirectTo: 'app' },
  { path: 'audit', redirectTo: 'app/tools/audit' },
  {
    path: 'vault/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/vault/vault-page/vault-page').then((m) => m.VaultPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' },
];
