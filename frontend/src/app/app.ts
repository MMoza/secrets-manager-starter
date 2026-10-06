import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Auth } from './core/auth/auth';
import { Header } from './layout/header';
import { Sidebar } from './layout/sidebar';

/**
 * Shell de la aplicación: topbar + sidebar + la ruta activa. El drawer
 * de navegación móvil se gestiona aquí (lo abren el topbar y lo cierran
 * el sidebar, el scrim y la navegación). Toda la composición vive fuera
 * de las features para que estas sean intercambiables.
 */
@Component({
  imports: [RouterOutlet, Header, Sidebar],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(Auth);

  /** Drawer de navegación (solo móvil). */
  protected readonly drawerOpen = signal(false);
}
