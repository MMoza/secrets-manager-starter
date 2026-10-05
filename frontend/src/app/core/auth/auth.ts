import { HttpErrorResponse } from '@angular/common/http';
import { computed, Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { SessionResponse } from '../../shared/models/auth.models';
import { AuthApi } from './auth-api';
import { Verifier } from '../crypto/verifier';

/** Estado de la sesión según lo que ve la UI (signals, ADR-007). */
export type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

/**
 * Estado y flujo de autenticación del cliente. La sesión vive solo en
 * memoria (nunca en localStorage): al recargar se restaura con
 * GET /api/auth/session vía provideAppInitializer.
 */
@Service()
export class Auth {
  private readonly api = inject(AuthApi);
  private readonly verifier = inject(Verifier);

  readonly status = signal<SessionStatus>('loading');
  readonly session = signal<SessionResponse | null>(null);
  readonly email = computed(() => this.session()?.email ?? null);

  /**
   * Restaura la sesión al arrancar la aplicación. Un 401 es el camino
   * normal de usuario sin sesión; cualquier otro fallo (backend caído)
   * también deja la app en anónimo para que el login lo reintente.
   */
  async restore(): Promise<void> {
    try {
      this.setSession(await firstValueFrom(this.api.session()));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse)) {
        throw error;
      }
      this.expire(error.status !== 401 ? 'auth.restore' : undefined);
    }
  }

  /**
   * Login en dos pasos (ADR-002): prelogin → derivar verificador en
   * cliente (ADR-004) → login. Los errores (404, 401, 429) se propagan
   * tal cual como HttpErrorResponse para que la UI los traduzca.
   */
  async login(email: string, password: string): Promise<void> {
    try {
      const { authKdf } = await firstValueFrom(this.api.prelogin(email));
      const verifier = await this.verifier.derive(password, authKdf);
      this.setSession(await firstValueFrom(this.api.login({ email, verifier })));
    } catch (error) {
      // Un login fallido nunca debe dejar la app en otro estado
      this.expire();
      throw error;
    }
  }

  /** Cierra la sesión en servidor y limpia el estado en cliente. */
  async logout(): Promise<void> {
    await firstValueFrom(this.api.logout());
    this.expire();
  }

  /** Pasa a anónimo; si reason viene dado, deja constancia del fallo. */
  expire(reason?: string): void {
    if (reason) {
      console.warn(`Sesión perdida (${reason})`);
    }
    this.session.set(null);
    this.status.set('anonymous');
  }

  private setSession(session: SessionResponse): void {
    this.session.set(session);
    this.status.set('authenticated');
  }
}
