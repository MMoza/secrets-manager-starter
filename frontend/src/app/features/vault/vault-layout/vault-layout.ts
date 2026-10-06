import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';
import { Unlock } from '../../auth/unlock/unlock';

/**
 * Contexto de vault (UX §6, ADR-017): padre de
 * `/app/vaults/:vaultId/*`. Carga el vault de la ruta (unlock si está
 * bloqueado), muestra nombre + recuento y las pestañas contextuales
 * Secretos · Carpetas — tabs, no una segunda sidebar — y deja que las
 * rutas hijas pinten en el outlet. La estructura de tres paneles de
 * ADR-013 queda aquí enmendada: lista y detalle son rutas propias
 * (UX §7/§8).
 */
@Component({
  selector: 'app-vault-layout',
  imports: [RouterLink, RouterOutlet, Unlock, Icon],
  templateUrl: './vault-layout.html',
  styleUrl: './vault-layout.css',
})
export class VaultLayout {
  protected readonly vault = inject(VaultState);
  private readonly route = inject(ActivatedRoute);

  /** Id de la ruta como señal: cambia al navegar entre vaults. */
  protected readonly vaultId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('vaultId') ?? '')),
    {
      initialValue: this.route.snapshot.paramMap.get('vaultId') ?? '',
    },
  );

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Recuento en una sola interpolación, con plural. */
  protected readonly countLabel = computed(() => {
    const total = this.vault.secrets().length;
    return `${total} ${total === 1 ? 'secreto' : 'secretos'}`;
  });

  constructor() {
    // Un único disparador: o está bloqueado (mostrar unlock) o hay que
    // abrir el vault de la ruta. Evita dobles cargas al combinar
    // paramMap con el estado de sesión (mismo patrón que ADR-013).
    effect(() => {
      if (this.vault.status() === 'locked') {
        this.loading.set(false);
        return;
      }
      const id = this.vaultId();
      if (id) {
        void this.load(id);
      }
    });
  }

  protected retry(): void {
    const id = this.vaultId();
    if (id) {
      void this.load(id);
    }
  }

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      await this.vault.openVault(id);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo abrir el vault.'));
    } finally {
      this.loading.set(false);
    }
  }
}
