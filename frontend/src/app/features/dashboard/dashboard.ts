import { Component, inject } from '@angular/core';
import { Auth } from '../../core/auth/auth';

/**
 * Dashboard provisional de la Phase 4: confirma la sesión restaurada.
 * Los vaults llegan en la Phase 5; de momento solo se muestra que la
 * sesión está viva y quién la tiene abierta.
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  protected readonly auth = inject(Auth);
}
