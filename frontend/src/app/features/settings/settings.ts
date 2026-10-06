import { Component, inject } from '@angular/core';
import { Auth } from '../../core/auth/auth';
import { Theme, type ThemeName } from '../../core/theme/theme';
import { Icon } from '../../shared/ui/icon';

/**
 * Ruta /app/settings (UX §17): ajustes generales agrupados. Solo lo
 * que existe hoy — apariencia y la cuenta activa —; el resto de
 * grupos (idioma, notificaciones, integraciones) aparecerá cuando
 * tenga funcionalidad real detrás (UX §29.6).
 */
@Component({
  selector: 'app-settings',
  imports: [Icon],
  templateUrl: './settings.html',
})
export class Settings {
  protected readonly auth = inject(Auth);
  protected readonly theme = inject(Theme);

  protected readonly themes: { value: ThemeName; label: string; icon: 'moon' | 'sun' }[] = [
    { value: 'dark', label: 'Oscuro', icon: 'moon' },
    { value: 'light', label: 'Claro', icon: 'sun' },
  ];

  protected select(value: ThemeName): void {
    this.theme.set(value);
  }
}
