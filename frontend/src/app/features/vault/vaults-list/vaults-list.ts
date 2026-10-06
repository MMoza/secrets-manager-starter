import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../../core/auth/auth';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState, type VaultStats } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';
import { Unlock } from '../../auth/unlock/unlock';

/**
 * Ruta /app/vaults (UX §5): lista de vaults con sus recuentos de
 * metadata («X secretos · Y carpetas», sin descifrar) y creación de
 * uno nuevo. Si el vault está bloqueado (recarga, auto-lock) muestra
 * el prompt de unlock antes que nada (ADR-013). El backup ya no vive
 * aquí: es la herramienta global /app/tools/backups (UX §15).
 */
@Component({
  selector: 'app-vaults-list',
  imports: [RouterLink, ReactiveFormsModule, Unlock, DatePipe, Icon],
  templateUrl: './vaults-list.html',
})
export class VaultsList {
  protected readonly auth = inject(Auth);
  protected readonly vault = inject(VaultState);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
  });
  protected readonly creating = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Recuentos por vault: se piden al entrar y cada vez que cambia el
    // listado (crear vault o importar un backup)
    effect(() => {
      if (this.vault.status() === 'unlocked' && this.vault.vaults().length > 0) {
        void this.vault.loadStats();
      }
    });
  }

  protected stat(vaultId: string): VaultStats | undefined {
    return this.vault.stats()[vaultId];
  }

  /** Recuento de un vault como frase de lista (UX §5), o «…» si falta. */
  protected statsLabel(vaultId: string): string {
    const stats = this.stat(vaultId);
    if (!stats) {
      return '…';
    }
    return (
      `${stats.secrets} ${stats.secrets === 1 ? 'secreto' : 'secretos'} · ` +
      `${stats.folders} ${stats.folders === 1 ? 'carpeta' : 'carpetas'}`
    );
  }

  protected async createVault(): Promise<void> {
    if (this.form.invalid || this.creating()) {
      this.form.controls.name.markAllAsTouched();
      return;
    }

    this.creating.set(true);
    this.error.set(null);

    try {
      await this.vault.createVault(this.form.controls.name.value.trim());
      this.form.reset({ name: '' });
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo crear el vault.'));
    } finally {
      this.creating.set(false);
    }
  }
}
