import { Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { Icon } from '../shared/ui/icon';

/**
 * Navegación lateral (UX §2/§3, ADR-017): grupos Resumen · Vaults ·
 * Herramientas · Cuenta sobre el mapa `/app`. En escritorio es una
 * columna fija de 248px; en móvil es el drawer que abre el shell y
 * notifica `close` al elegir un destino. Solo enlaza pantallas que
 * existen hoy (UX §29.6).
 */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {
  protected readonly auth = inject(Auth);

  /** Drawer abierto (solo afecta en móvil). */
  readonly open = input(false);

  /** Pide al shell cerrar el drawer móvil. */
  readonly close = output<void>();
}
