import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  backupFileName,
  MAX_BACKUP_BYTES,
  parseBackup,
  serializeBackup,
} from '../../../core/backup/backup';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';
import { Unlock } from '../../auth/unlock/unlock';

/**
 * Ruta /app/tools/backups (UX §15, ADR-015.3): export e import de la
 * cuenta, ahora como herramienta global en lugar de una sección del
 * dashboard. Bloqueo compartido de export/import, progreso «n de m»
 * durante la importación y avisos de resultado. Exportar necesita la
 * Vault Key viva, así que con el vault bloqueado se muestra el unlock.
 */
@Component({
  selector: 'app-backups',
  imports: [Unlock, Icon],
  templateUrl: './backups.html',
})
export class Backups {
  protected readonly vault = inject(VaultState);

  protected readonly busy = signal(false);
  protected readonly progress = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  /** Exporta todos los vaults en claro y lo descarga vía a[download]. */
  protected async exportBackup(): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);

    try {
      const text = serializeBackup(await this.vault.exportBackup());
      if (new Blob([text]).size > MAX_BACKUP_BYTES) {
        throw new Error('El backup supera los 10 MB permitidos.');
      }

      this.downloadText(backupFileName(), text);
      this.notice.set(
        'Backup descargado en claro: contiene todos tus secretos. ' +
          'Guárdalo con cuidado y bórralo cuando hayas terminado de restaurarlo.',
      );
    } catch (error) {
      this.error.set(describeBackupError(error, 'No se pudo exportar el backup.'));
    } finally {
      this.busy.set(false);
    }
  }

  /** Valida el archivo y crea recursos nuevos con progreso «n de m». */
  protected async importBackup(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.busy()) {
      return;
    }

    if (file.size > MAX_BACKUP_BYTES) {
      this.error.set('El archivo supera los 10 MB permitidos.');
      this.notice.set(null);
      return;
    }

    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.progress.set(null);

    try {
      const backup = parseBackup(await file.text());
      const counts = await this.vault.importBackup(backup, (done, total) =>
        this.progress.set(`${done} de ${total}`),
      );
      this.notice.set(
        `Importados ${plural(counts.vaults, 'vault nuevo', 'vaults nuevos')}, ` +
          `${plural(counts.folders, 'carpeta nueva', 'carpetas nuevas')} y ` +
          `${plural(counts.secrets, 'secreto nuevo', 'secretos nuevos')}. ` +
          'Importar no fusiona: repetir la operación crea otra copia.',
      );
    } catch (error) {
      this.error.set(describeBackupError(error, 'No se pudo importar el backup.'));
    } finally {
      this.busy.set(false);
      this.progress.set(null);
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
