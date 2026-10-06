import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import {
  backupFileName,
  MAX_BACKUP_BYTES,
  parseBackup,
  serializeBackup,
} from '../../core/backup/backup';
import { errorMessage } from '../../core/http/error-message';
import { VaultState } from '../../core/vault/vault-state';
import { Icon } from '../../shared/ui/icon';
import { Unlock } from '../auth/unlock/unlock';

/**
 * Panel de entrada tras el login: lista los vaults ya descifrados y
 * permite crear uno. Si el vault está bloqueado (recarga, auto-lock)
 * muestra el prompt de unlock antes que nada (ADR-013). El bloque de
 * Backup (ADR-015.3) solo aparece desbloqueado: exportar necesita la
 * Vault Key y el archivo sale en claro.
 */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, ReactiveFormsModule, Unlock, DatePipe, Icon],
  templateUrl: './dashboard.html',
})
export class Dashboard {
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

  // Backup (ADR-015.3): bloqueo compartido de export/import, progreso
  // «n de m» durante la importación y avisos de resultado
  protected readonly backupBusy = signal(false);
  protected readonly backupProgress = signal<string | null>(null);
  protected readonly backupNotice = signal<string | null>(null);
  protected readonly backupError = signal<string | null>(null);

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

  /** Exporta todos los vaults en claro y lo descarga vía a[download]. */
  protected async exportBackup(): Promise<void> {
    if (this.backupBusy()) {
      return;
    }
    this.backupBusy.set(true);
    this.backupError.set(null);
    this.backupNotice.set(null);

    try {
      const text = serializeBackup(await this.vault.exportBackup());
      if (new Blob([text]).size > MAX_BACKUP_BYTES) {
        throw new Error('El backup supera los 10 MB permitidos.');
      }

      this.downloadText(backupFileName(), text);
      this.backupNotice.set(
        'Backup descargado en claro: contiene todos tus secretos. ' +
          'Guárdalo con cuidado y bórralo cuando hayas terminado de restaurarlo.',
      );
    } catch (error) {
      this.backupError.set(describeBackupError(error, 'No se pudo exportar el backup.'));
    } finally {
      this.backupBusy.set(false);
    }
  }

  /** Valida el archivo y crea recursos nuevos con progreso «n de m». */
  protected async importBackup(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.backupBusy()) {
      return;
    }

    if (file.size > MAX_BACKUP_BYTES) {
      this.backupError.set('El archivo supera los 10 MB permitidos.');
      this.backupNotice.set(null);
      return;
    }

    this.backupBusy.set(true);
    this.backupError.set(null);
    this.backupNotice.set(null);
    this.backupProgress.set(null);

    try {
      const backup = parseBackup(await file.text());
      const counts = await this.vault.importBackup(backup, (done, total) =>
        this.backupProgress.set(`${done} de ${total}`),
      );
      this.backupNotice.set(
        `Importados ${plural(counts.vaults, 'vault nuevo', 'vaults nuevos')}, ` +
          `${plural(counts.folders, 'carpeta nueva', 'carpetas nuevas')} y ` +
          `${plural(counts.secrets, 'secreto nuevo', 'secretos nuevos')}. ` +
          'Importar no fusiona: repetir la operación crea otra copia.',
      );
    } catch (error) {
      this.backupError.set(describeBackupError(error, 'No se pudo importar el backup.'));
    } finally {
      this.backupBusy.set(false);
      this.backupProgress.set(null);
    }
  }

  /** Descarga manual con a[download] y revocación inmediata (ADR-015.3). */
  private downloadText(name: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * El validador y la operación lanzan errores ya redactados para la
 * persona («errores claros» del ADR-015.3); solo lo de red pasa por
 * el traductor de problem+json.
 */
function describeBackupError(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    return errorMessage(error, fallback);
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
