import { HttpErrorResponse } from '@angular/common/http';
import { computed, Service, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { KdfParams, SessionResponse } from '../../shared/models/auth.models';
import { AuthApi } from './auth-api';
import { Verifier } from '../crypto/verifier';
import { MasterKey } from '../crypto/master-key';
import { bytesToBase64 } from '../crypto/base64';
import { wrapVaultKey } from '../crypto/vault-key';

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
  private readonly masterKey = inject(MasterKey);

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

  /**
   * Registro (ADR-002/004, ADR-018.3): todo el material se genera aquí —
   * dos rutas de derivación con salts distintos, el verificador que verá
   * el servidor y una Vault Key aleatoria envuelta con la Master Key.
   * El contrato exige login después del 201, así que el camino termina
   * en `login()` con la sesión ya montada.
   */
  async register(email: string, password: string): Promise<void> {
    try {
      const authKdf = randomKdfParams();
      const encKdf = randomKdfParams();

      const verifier = await this.verifier.derive(password, authKdf);
      const master = await this.masterKey.derive(password, encKdf);
      const vaultKey = crypto.getRandomValues(new Uint8Array(32));
      const wrappedVaultKey = await wrapVaultKey(vaultKey, master);

      await firstValueFrom(
        this.api.register({ email, authKdf, verifier, encKdf, wrappedVaultKey }),
      );
      await this.login(email, password);
    } catch (error) {
      // Igual que un login fallido: nunca dejar la app en otro estado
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

/**
 * Params que el cliente elige al crear la cuenta: ADR-004 (m = 64 MiB,
 * t = 3, p = 1 — los mismos que usa `DevUserMaterialFactory` en PHP)
 * con un salt fresco de 16 bytes. Auth y enc nunca comparten salt.
 */
function randomKdfParams(): KdfParams {
  return {
    salt: bytesToBase64(crypto.getRandomValues(new Uint8Array(16))),
    memory: 65536,
    time: 3,
    threads: 1,
  };
}
