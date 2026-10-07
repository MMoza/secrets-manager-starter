import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { Theme } from '../core/theme/theme';
import { VaultState } from '../core/vault/vault-state';
import { Icon } from '../shared/ui/icon';

/**
 * Topbar de la aplicación (§14/§25.4): marca `mln-vaults`, control del
 * tema, estado del vault (lock state, §19.3), bloqueo manual y salida.
 * Es el único punto de la UI que muestra el email y lanza el logout.
 * En móvil emite `menuToggle` para abrir el drawer del shell.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink, Icon],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  protected readonly auth = inject(Auth);
  protected readonly vault = inject(VaultState);
  protected readonly theme = inject(Theme);
  private readonly router = inject(Router);

  /** Estado del drawer móvil (lo gestiona el shell). */
  readonly drawerOpen = input(false);

  /** Pide al shell abrir/cerrar el drawer de navegación. */
  readonly menuToggle = output<void>();

  /** El wordmark gráfico solo aparece cuando su fichero carga (ADR-018.6). */
  protected readonly logoLoaded = signal(false);

  /** Sin sesión la marca lleva a la landing; con sesión, al resumen (ADR-018.2). */
  protected readonly brandTarget = computed(() =>
    this.auth.status() === 'authenticated' ? '/app' : '/',
  );

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
