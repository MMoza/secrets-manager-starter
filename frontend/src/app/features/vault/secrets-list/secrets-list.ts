import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VaultState } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';
import { secretTypeLabel } from '../../../shared/vault-types';

/**
 * Ruta `/app/vaults/:vaultId/secrets` (UX §7): lista del vault con
 * buscador, filtro de carpeta y favoritos sobre los datos ya
 * descifrados en memoria (DOMAIN regla 10). Cada secreto lleva a su
 * pantalla de detalle (UX §8) y «Nuevo» al editor. El filtro de
 * carpetas vive aquí como control, no como panel: la gestión de
 * carpetas es la ruta hermana /folders (UX §9).
 */
@Component({
  selector: 'app-secrets-list',
  imports: [RouterLink, Icon],
  templateUrl: './secrets-list.html',
  styleUrl: './secrets-list.css',
})
export class SecretsList {
  protected readonly vault = inject(VaultState);

  protected readonly search = signal('');
  protected readonly folderFilter = signal<string | null>(null);
  protected readonly favoritesOnly = signal(false);

  protected readonly typeLabel = secretTypeLabel;

  /** Id del vault activo para construir las rutas absolutas. */
  protected readonly vaultId = computed(() => this.vault.activeVault()?.id ?? '');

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

  /** Secretos por carpeta para el desplegable del filtro. */
  protected readonly folderCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const secret of this.vault.secrets()) {
      if (secret.folderId !== null) {
        counts.set(secret.folderId, (counts.get(secret.folderId) ?? 0) + 1);
      }
    }
    return counts;
  });

  protected onFolderChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.folderFilter.set(value === '' ? null : value);
  }

  protected toggleFavorites(): void {
    this.favoritesOnly.update((value) => !value);
  }

  protected detailTarget(secretId: string): (string | number)[] {
    return ['/app/vaults', this.vaultId(), 'secrets', secretId];
  }

  protected newTarget(): (string | number)[] {
    return ['/app/vaults', this.vaultId(), 'secrets', 'new'];
  }
}
