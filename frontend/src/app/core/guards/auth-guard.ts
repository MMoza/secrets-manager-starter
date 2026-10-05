import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { Auth } from '../auth/auth';

/**
 * Protege rutas privadas: sin sesión redirige a /login. La sesión se
 * restaura antes de navegar (provideAppInitializer), así que al llegar
 * aquí status() ya es 'authenticated' o 'anonymous'.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);

  return auth.status() === 'authenticated'
    ? true
    : inject(Router).createUrlTree(['/login']);
};
