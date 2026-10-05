import { provideHttpClient, withInterceptors, withXsrfConfiguration } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Auth } from './core/auth/auth';
import { sessionExpiryInterceptor } from './core/http/session-expiry-interceptor';
import { AutoLock } from './core/vault/auto-lock';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([sessionExpiryInterceptor]),
      // Doble cookie CSRF (ADR-007/008): mismo par cookie/cabecera que
      // el XsrfSubscriber del backend. El interceptor XSRF de HttpClient
      // añade la cabecera en toda mutación mismo-origen.
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN',
      }),
    ),
    // Restaura la sesión antes del primer router.navigate: los guards
    // deciden sobre un estado ya resuelto.
    provideAppInitializer(() => inject(Auth).restore()),
    // Arranca la escucha de inactividad del auto-lock (ADR-013)
    provideAppInitializer(() => inject(AutoLock).start()),
  ],
};
