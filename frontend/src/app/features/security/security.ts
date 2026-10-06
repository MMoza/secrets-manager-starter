import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { INACTIVITY_MS } from '../../core/vault/auto-lock';
import { VaultState } from '../../core/vault/vault-state';
import { Icon } from '../../shared/ui/icon';

/**
 * Ruta /app/security (UX §16): estado y política de seguridad de la
 * cuenta, separada de los ajustes generales. Solo información y
 * acciones reales — estado del vault con bloqueo manual, auto-lock,
 * la política de recuperación imposible del modelo zero-knowledge y
 * el acceso a la auditoría (ADR-016.5). Nada de secciones ficticias.
 */
@Component({
  selector: 'app-security',
  imports: [RouterLink, Icon],
  templateUrl: './security.html',
})
export class Security {
  protected readonly auth = inject(Auth);
  protected readonly vault = inject(VaultState);

  /** Minutos de auto-lock tal y como los configura ADR-013. */
  protected readonly autoLockMinutes = Math.round(INACTIVITY_MS / 60_000);
}
