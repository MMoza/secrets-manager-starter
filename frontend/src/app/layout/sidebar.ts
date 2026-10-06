import { Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { VaultState } from '../core/vault/vault-state';
import { Icon } from '../shared/ui/icon';

/**
 * Navegación lateral (§14/§25.4): Inicio, la lista de vaults de la
 * sesión y la cuenta (auditoría, ADR-016.5). En escritorio es una
 * columna fija de 248px; en móvil es el drawer que abre el shell y
 * notifica `close` al elegir un destino.
 */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {
  protected readonly auth = inject(Auth);
  protected readonly vault = inject(VaultState);

  /** Drawer abierto (solo afecta en móvil). */
  readonly open = input(false);

  /** Pide al shell cerrar el drawer móvil. */
  readonly close = output<void>();
}
