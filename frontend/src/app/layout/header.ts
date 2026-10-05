import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { VaultState } from '../core/vault/vault-state';

/**
 * Cabecera de la aplicación: identidad de la sesión, bloqueo manual del
 * vault y salida. Es el único punto de la UI que muestra el email y
 * lanza el logout.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  protected readonly auth = inject(Auth);
  protected readonly vault = inject(VaultState);
  private readonly router = inject(Router);

  protected async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
