import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuditApi } from '../../core/audit/audit-api';
import { Auth } from '../../core/auth/auth';
import { errorMessage } from '../../core/http/error-message';
import { VaultState } from '../../core/vault/vault-state';
import { EVENT_LABELS } from '../../shared/audit-events';
import type { AuditEvent, AuditLogItem } from '../../shared/models/audit.models';
import { Icon } from '../../shared/ui/icon';
import { Unlock } from '../auth/unlock/unlock';

/** Eventos que muestra la actividad reciente del Overview (UX §4). */
const RECENT_COUNT = 5;

/**
 * Ruta /app (UX §4): la pantalla posterior al login. Pequeña y útil —
 * saludo, recuento de vaults y secretos (metadata, sin descifrar),
 * actividad reciente de la auditoría (ADR-016) y tres acciones
 * rápidas. Con el vault bloqueado ofrece el unlock antes que nada
 * (ADR-013); no es un panel de estadísticas.
 */
@Component({
  selector: 'app-overview',
  imports: [RouterLink, Unlock, DatePipe, Icon],
  templateUrl: './overview.html',
})
export class Overview {
  protected readonly auth = inject(Auth);
  protected readonly vault = inject(VaultState);
  private readonly audit = inject(AuditApi);

  protected readonly recent = signal<AuditLogItem[]>([]);
  protected readonly recentLoading = signal(true);
  protected readonly recentError = signal<string | null>(null);

  /** Saludo según la hora local; se recalcula al crear el componente. */
  protected readonly greeting = greeting();

  /** Total de secretos contando por vault (solo metadata). */
  protected readonly secretCount = computed(() => {
    const stats = Object.values(this.vault.stats());
    if (this.vault.vaults().length > 0 && stats.length === 0) {
      return null; // Todavía no llegaron los recuentos
    }
    return stats.reduce((total, item) => total + item.secrets, 0);
  });

  /** Recuento de vaults como frase («1 vault», «3 vaults»). */
  protected readonly vaultCountLabel = computed(() => {
    const count = this.vault.vaults().length;
    return `${count} ${count === 1 ? 'vault' : 'vaults'}`;
  });

  /**
   * Con un solo vault se va directo a su pantalla de creación; con
   * varios, a la lista para que la persona elija dónde crearlo
   * (UX §4, acciones rápidas).
   */
  protected readonly newSecretTarget = computed(() => this.singleVaultTarget('secrets', 'new'));
  protected readonly newFolderTarget = computed(() => this.singleVaultTarget('folders'));

  private singleVaultTarget(...tail: string[]): (string | number)[] {
    const vaults = this.vault.vaults();
    return vaults.length === 1 ? ['/app/vaults', vaults[0].id, ...tail] : ['/app/vaults'];
  }

  constructor() {
    void this.loadRecent();

    // Mismos recuentos que en /app/vaults: al entrar y al cambiar el listado
    effect(() => {
      if (this.vault.status() === 'unlocked' && this.vault.vaults().length > 0) {
        void this.vault.loadStats();
      }
    });
  }

  protected eventLabel(event: AuditEvent): string {
    return EVENT_LABELS[event] ?? event;
  }

  private async loadRecent(): Promise<void> {
    try {
      const page = await firstValueFrom(this.audit.list({ page: 1, pageSize: RECENT_COUNT }));
      this.recent.set(page.items);
    } catch (error) {
      this.recentError.set(errorMessage(error, 'No se pudo cargar la actividad reciente.'));
    } finally {
      this.recentLoading.set(false);
    }
  }
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 14) {
    return 'Buenos días';
  }
  if (hour >= 14 && hour < 21) {
    return 'Buenas tardes';
  }
  return 'Buenas noches';
}
