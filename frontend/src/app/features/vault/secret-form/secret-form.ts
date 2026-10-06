import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { VaultState } from '../../../core/vault/vault-state';
import { SecretEditor } from '../secret-editor/secret-editor';

/**
 * Rutas `…/secrets/new` y `…/secrets/:secretId/edit` (UX §8): envuelven
 * el formulario fijo por tipo de ADR-013 y convierten sus outputs en
 * navegación — creado → detalle, guardado → detalle, cancelado →
 * vuelta, eliminado → lista. El modo sale de `route.data`, así que un
 * solo componente cubre crear y editar.
 */
@Component({
  selector: 'app-secret-form',
  imports: [RouterLink, SecretEditor],
  templateUrl: './secret-form.html',
})
export class SecretForm {
  protected readonly vault = inject(VaultState);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly mode: 'new' | 'edit' =
    this.route.snapshot.data['mode'] === 'edit' ? 'edit' : 'new';

  /** Id del secreto de la ruta (solo presente en modo edición). */
  protected readonly secretId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('secretId') ?? '')),
    {
      initialValue: this.route.snapshot.paramMap.get('secretId') ?? '',
    },
  );

  protected readonly vaultId = computed(() => this.vault.activeVault()?.id ?? '');

  protected readonly secret = computed(() => {
    if (this.mode !== 'edit') {
      return null;
    }
    const id = this.secretId();
    return this.vault.secrets().find((item) => item.id === id) ?? null;
  });

  protected async onCreated(id: string): Promise<void> {
    await this.router.navigate(['/app/vaults', this.vaultId(), 'secrets', id]);
  }

  protected async onSaved(): Promise<void> {
    await this.router.navigate(['/app/vaults', this.vaultId(), 'secrets', this.secretId()]);
  }

  protected async onDeleted(): Promise<void> {
    await this.router.navigate(this.listTarget());
  }

  protected async onCancelled(): Promise<void> {
    if (this.mode === 'new') {
      await this.router.navigate(this.listTarget());
    } else {
      await this.router.navigate(['/app/vaults', this.vaultId(), 'secrets', this.secretId()]);
    }
  }

  protected listTarget(): (string | number)[] {
    return ['/app/vaults', this.vaultId(), 'secrets'];
  }
}
