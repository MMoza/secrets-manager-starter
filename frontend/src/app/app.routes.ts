import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { guestGuard } from './core/guards/guest-guard';

/**
 * Rutas perezosas (loadComponent): cada feature se descarga al entrar.
 * El wildcard redirige al dashboard, que a su vez manda a /login si no
 * hay sesión.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'vault/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/vault/vault-page/vault-page').then((m) => m.VaultPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: '**', redirectTo: 'dashboard' },
];
