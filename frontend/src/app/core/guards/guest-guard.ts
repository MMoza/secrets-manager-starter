import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { Auth } from '../auth/auth';

/**
 * Impide entrar a /login con sesión abierta: manda al dashboard. No es
 * seguridad (cualquiera puede escribir la URL de otra ruta), solo UX.
 */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(Auth);

  return auth.status() === 'authenticated'
    ? inject(Router).createUrlTree(['/dashboard'])
    : true;
};
