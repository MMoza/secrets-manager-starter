import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState } from '../../../core/vault/vault-state';
import type { FolderView, SecretView } from '../../../shared/models/vault.models';
import { Icon } from '../../../shared/ui/icon';
import { secretTypeLabel } from '../../../shared/vault-types';
import { Unlock } from '../../auth/unlock/unlock';
import { SecretEditor } from '../secret-editor/secret-editor';

/**
 * Vista de un vault con tres paneles: carpetas · lista de secretos con
 * buscador · editor (ADR-013). Responsive en CSS puro: en móvil solo se
 * ve un panel y se navega con las pestañas superiores. La búsqueda es
 * 100% cliente sobre los datos ya descifrados (DOMAIN regla 10).
 */
@Component({
  selector: 'app-vault-page',
  imports: [RouterLink, Unlock, SecretEditor, Icon],
  templateUrl: './vault-page.html',
  styleUrl: './vault-page.css',
})
export class VaultPage {
  protected readonly vault = inject(VaultState);
  private readonly route = inject(ActivatedRoute);

  /** Id de la ruta como señal: cambia al navegar entre vaults. */
  protected readonly vaultId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    {
      initialValue: this.route.snapshot.paramMap.get('id') ?? '',
    },
  );

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly search = signal('');
  protected readonly folderFilter = signal<string | null>(null);
  protected readonly favoritesOnly = signal(false);

  protected readonly selectedId = signal<string | null>(null);
  protected readonly creatingNew = signal(false);
  protected readonly mobilePanel = signal<'folders' | 'list' | 'editor'>('list');

  protected readonly newFolderName = signal('');
  protected readonly renamingId = signal<string | null>(null);
  protected readonly renameValue = signal('');

  protected readonly typeLabel = secretTypeLabel;

  protected readonly selected = computed(() => {
    const id = this.selectedId();
    return this.vault.secrets().find((secret) => secret.id === id) ?? null;
  });

  /** Filtro de carpeta + favoritos + texto, todo sobre datos en memoria. */
  protected readonly visibleSecrets = computed(() => {
    const folder = this.folderFilter();
    const favoritesOnly = this.favoritesOnly();
    const needle = this.search().trim().toLowerCase();

    return this.vault.secrets().filter((secret) => {
      if (folder !== null && secret.folderId !== folder) {
        return false;
      }
      if (favoritesOnly && !secret.favorite) {
        return false;
      }
      if (needle === '') {
        return true;
      }
      return `${secret.title} ${JSON.stringify(secret.payload)}`.toLowerCase().includes(needle);
    });
  });

  protected readonly folderCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const secret of this.vault.secrets()) {
      if (secret.folderId !== null) {
        counts.set(secret.folderId, (counts.get(secret.folderId) ?? 0) + 1);
      }
    }
    return counts;
  });

  constructor() {
    // Un único disparador: o está bloqueado (mostrar unlock) o hay que
    // abrir el vault de la ruta. Evita dobles cargas al combinar
    // paramMap con el estado de sesión.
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

  // ── Lista ──────────────────────────────────────────────────────────

  protected selectFolder(id: string | null): void {
    this.error.set(null);
    this.folderFilter.set(id);
    this.mobilePanel.set('list');
  }

  protected toggleFavorites(): void {
    this.favoritesOnly.update((value) => !value);
  }

  protected selectSecret(secret: SecretView): void {
    this.error.set(null);
    this.selectedId.set(secret.id);
    this.creatingNew.set(false);
    this.mobilePanel.set('editor');
  }

  protected startNew(): void {
    this.error.set(null);
    this.selectedId.set(null);
    this.creatingNew.set(true);
    this.mobilePanel.set('editor');
  }

  protected onCreated(id: string): void {
    this.creatingNew.set(false);
    this.selectedId.set(id);
  }

  protected onDeleted(): void {
    this.selectedId.set(null);
    this.creatingNew.set(false);
    this.mobilePanel.set('list');
  }

  protected onCancelled(): void {
    this.creatingNew.set(false);
    this.mobilePanel.set('list');
  }

  // ── Carpetas ──────────────────────────────────────────────────────

  protected async createFolder(): Promise<void> {
    const id = this.vaultId();
    const name = this.newFolderName().trim();
    if (!id || !name) {
      return;
    }

    this.error.set(null);
    try {
      await this.vault.createFolder(id, name);
      this.newFolderName.set('');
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
      if (this.folderFilter() === folder.id) {
        this.folderFilter.set(null);
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo eliminar la carpeta.'));
    }
  }

  // ── Interno ───────────────────────────────────────────────────────

  private async load(id: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      await this.vault.openVault(id);

      // Si el filtro o la selección apuntaban a algo que ya no existe,
      // se limpian para no mostrar un estado huérfano.
      if (this.folderFilter() && !this.vault.folders().some((f) => f.id === this.folderFilter())) {
        this.folderFilter.set(null);
      }
      if (this.selectedId() && !this.vault.secrets().some((s) => s.id === this.selectedId())) {
        this.selectedId.set(null);
        this.creatingNew.set(false);
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo abrir el vault.'));
    } finally {
      this.loading.set(false);
    }
  }
}
