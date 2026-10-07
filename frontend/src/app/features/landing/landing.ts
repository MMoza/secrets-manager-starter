import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../shared/ui/icon';

/**
 * Landing pública en `/` (UX §20, ADR-018.1): deliberadamente pequeña —
 * hero con los dos accesos, tres garantías, la nota de seguridad
 * honesta y un CTA final. El header (topbar) lleva arriba a la derecha
 * los accesos de login y registro; esta pantalla no monta sidebar.
 */
@Component({
  selector: 'app-landing',
  imports: [RouterLink, Icon],
  templateUrl: './landing.html',
})
export class Landing {
  /** El wordmark gráfico solo aparece cuando su fichero carga (ADR-018.6). */
  protected readonly logoLoaded = signal(false);
}
