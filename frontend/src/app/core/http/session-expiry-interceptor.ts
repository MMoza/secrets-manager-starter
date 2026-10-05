import { HttpErrorResponse } from '@angular/common/http';
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Auth } from '../auth/auth';

/**
 * Un 401 en cualquier llamada a la API significa que la sesión ya no
 * vale (caducó, se invalidó o no existe): se limpia el estado y, si
 * acaba de perderse una sesión viva, se manda a /login. El error sigue
 * propagándose para que quien lo llamó también lo gestione (el
 * formulario de login, por ejemplo).
 *
 * Los inject() van en la parte síncrona: runInInjectionContext solo
 * cubre la construcción de la cadena, no las emisiones asíncronas —
 * inyectar dentro de catchError lanza NG0203 y rompe el arranque.
 */
export const sessionExpiryInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && req.url.startsWith('/api/')) {
        // Solo interesa navegar al perder una sesión viva: el 401 del
        // arranque (sin sesión) lo resuelve el flujo de restore y el del
        // login no debe tocar el formulario.
        const wasAuthenticated = auth.status() === 'authenticated';
        auth.expire();

        if (wasAuthenticated) {
          void router.navigate(['/login']);
        }
      }

      return throwError(() => error);
    }),
  );
};
