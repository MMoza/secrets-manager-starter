import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState } from '../../../core/vault/vault-state';
import type { FolderView } from '../../../shared/models/vault.models';
import { Icon } from '../../../shared/ui/icon';

/**
 * Ruta `…/folders` (UX §9): carpetas del vault con sus conteos de
 * secretos, creación, renombrado en línea y borrado con confirmación
 * (DOMAIN regla 6). El borrado no destruye secretos: vuelven a la
 * raíz. La gestión va aparte de la lista (UX §7) para que filtrar no
 * signifique editar.
 */
@Component({
  selector: 'app-folders',
  imports: [Icon, ReactiveFormsModule],
  templateUrl: './folders.html',
  styleUrl: './folders.css',
})
export class Folders {
  protected readonly vault = inject(VaultState);

  protected readonly vaultId = computed(() => this.vault.activeVault()?.id ?? '');

  /** Formulario reactivo como en el resto de la app (FormGroupDirective
   * es quien realmente dispara (ngSubmit) — sin él, no se envía nada). */
  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
  });

  protected readonly renamingId = signal<string | null>(null);
  protected readonly renameValue = signal('');
  protected readonly error = signal<string | null>(null);

  /** Recuento en una sola interpolación (TEXT CONDENSING del template). */
  protected readonly countLabel = computed(() => {
    const total = this.vault.folders().length;
    return `${total} ${total === 1 ? 'carpeta' : 'carpetas'}`;
  });

  /** Secretos de cada carpeta, sobre los datos en memoria. */
  protected readonly folderCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const secret of this.vault.secrets()) {
      if (secret.folderId !== null) {
        counts.set(secret.folderId, (counts.get(secret.folderId) ?? 0) + 1);
      }
    }
    return counts;
  });

  protected async createFolder(): Promise<void> {
    const id = this.vaultId();
    const name = this.form.controls.name.value.trim();
    if (!id || !name) {
      return;
    }

    this.error.set(null);
    try {
      await this.vault.createFolder(id, name);
      this.form.controls.name.setValue('');
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo crear la carpeta.'));
    }
  }

  protected startRename(folder: FolderView): void {
    this.renamingId.set(folder.id);
    this.renameValue.set(folder.name);
  }

  protected cancelRename(): void {
    this.renamingId.set(null);
  }

  protected async confirmRename(folder: FolderView): Promise<void> {
    if (this.renamingId() !== folder.id) {
      return;
    }
    const name = this.renameValue().trim();
    this.renamingId.set(null);
    if (!name || name === folder.name) {
      return;
    }

    this.error.set(null);
    try {
      await this.vault.renameFolder(folder.id, name);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo renombrar la carpeta.'));
    }
  }

  protected async deleteFolder(folder: FolderView): Promise<void> {
    if (!confirm(`¿Eliminar la carpeta «${folder.name}»? Sus secretos volverán a la raíz.`)) {
      return;
    }

    this.error.set(null);
    try {
      await this.vault.deleteFolder(folder.id);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo eliminar la carpeta.'));
    }
  }
}
