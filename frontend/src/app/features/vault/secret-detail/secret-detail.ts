import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';
import { secretTypeLabel } from '../../../shared/vault-types';

/**
 * Ruta `/app/vaults/:vaultId/secrets/:secretId` (UX §8): vista de solo
 * lectura del secreto con sus campos por tipo, metadata y las
 * acciones Editar · Copiar · Mostrar · Eliminar. La modificación pasa
 * por la ruta hermana `…/edit`, que abre el formulario — no hay
 * ningún modal gigante. El password nunca se muestra por defecto
 * (FRONTEND.md) y la eliminación pide confirmación (DOMAIN regla 6).
 */
@Component({
  selector: 'app-secret-detail',
  imports: [RouterLink, DatePipe, Icon],
  templateUrl: './secret-detail.html',
  styleUrl: './secret-detail.css',
})
export class SecretDetail {
  protected readonly vault = inject(VaultState);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  /** Id del secreto de la ruta como señal. */
  protected readonly secretId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('secretId') ?? '')),
    {
      initialValue: this.route.snapshot.paramMap.get('secretId') ?? '',
    },
  );

  protected readonly secret = computed(() => {
    const id = this.secretId();
    return this.vault.secrets().find((item) => item.id === id) ?? null;
  });

  protected readonly vaultId = computed(() => this.vault.activeVault()?.id ?? '');

  protected readonly folderName = computed(() => {
    const folderId = this.secret()?.folderId;
    if (folderId === null || folderId === undefined) {
      return null;
    }
    return this.vault.folders().find((folder) => folder.id === folderId)?.name ?? null;
  });

  protected readonly reveal = signal(false);
  protected readonly copiedField = signal<string | null>(null);
  protected readonly removing = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly typeLabel = secretTypeLabel;

  /** Enmascarado mientras el campo sensible esté oculto. */
  protected mask(value: string | undefined): string {
    return value ? '••••••••' : '—';
  }

  protected async copy(field: string, value: string | undefined): Promise<void> {
    if (!value || !navigator.clipboard) {
      return;
    }

    await navigator.clipboard.writeText(value);
    this.copiedField.set(field);
  }

  protected async remove(): Promise<void> {
    const secret = this.secret();
    if (!secret || this.removing()) {
      return;
    }

    if (!confirm(`¿Eliminar el secreto «${secret.title}»? Esta acción no se puede deshacer.`)) {
      return;
    }

    this.removing.set(true);
    this.error.set(null);

    try {
      await this.vault.deleteSecret(secret.id);
      await this.router.navigate(this.listTarget());
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo eliminar el secreto.'));
      this.removing.set(false);
    }
  }

  protected listTarget(): (string | number)[] {
    return ['/app/vaults', this.vaultId(), 'secrets'];
  }

  protected editTarget(): (string | number)[] {
    return ['/app/vaults', this.vaultId(), 'secrets', this.secretId(), 'edit'];
  }
}
