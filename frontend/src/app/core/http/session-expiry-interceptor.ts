import { HttpErrorResponse } from '@angular/common/http';
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Auth } from '../auth/auth';

/**
 * Un 401 en cualquier llamada a la API significa que la sesión ya no
 * vale (caducó, se invalidó o nunca existió): se limpia el estado y se
 * manda a /login. El error sigue propagándose para que quien lo llamó
 * también lo gestione (el formulario de login, por ejemplo).
 */
export const sessionExpiryInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && req.url.startsWith('/api/')) {
        inject(Auth).expire();
        void inject(Router).navigate(['/login']);
      }

      return throwError(() => error);
    }),
  );
};
