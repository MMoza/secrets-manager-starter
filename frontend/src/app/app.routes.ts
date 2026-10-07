import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { guestGuard } from './core/guards/guest-guard';

/**
 * Mapa de rutas de UX.md / ADR-017: todo lo autenticado vive bajo
 * `/app` con `authGuard`, las páginas públicas con `guestGuard`, y
 * cada feature se descarga al entrar (loadComponent). El contexto de
 * vault es un padre con rutas hijas (UX §6-§9); las rutas antiguas de
 * ADR-013 redirigen al mapa nuevo; el wildcard manda a /app, que a su
 * vez manda a /login si no hay sesión.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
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
  // Contexto de vault (UX §6-§9): pestañas Secretos · Carpetas y
  // detalle de secreto como ruta propia (UX §8, enmienda de ADR-013)
  {
    path: 'app/vaults/:vaultId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/vault/vault-layout/vault-layout').then((m) => m.VaultLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'secrets' },
      {
        path: 'secrets',
        loadComponent: () =>
          import('./features/vault/secrets-list/secrets-list').then((m) => m.SecretsList),
      },
      {
        path: 'secrets/new',
        data: { mode: 'new' },
        loadComponent: () =>
          import('./features/vault/secret-form/secret-form').then((m) => m.SecretForm),
      },
      {
        path: 'secrets/:secretId',
        loadComponent: () =>
          import('./features/vault/secret-detail/secret-detail').then((m) => m.SecretDetail),
      },
      {
        path: 'secrets/:secretId/edit',
        data: { mode: 'edit' },
        loadComponent: () =>
          import('./features/vault/secret-form/secret-form').then((m) => m.SecretForm),
      },
      {
        path: 'folders',
        loadComponent: () => import('./features/vault/folders/folders').then((m) => m.Folders),
      },
    ],
  },
  // Rutas legacy de ADR-013 → mapa nuevo (UX §26); el id viaja en el
  // redirect posicional que el Router sí resuelve
  { path: 'dashboard', redirectTo: 'app' },
  { path: 'audit', redirectTo: 'app/tools/audit' },
  { path: 'vault/:vaultId', redirectTo: 'app/vaults/:vaultId' },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' },
];
