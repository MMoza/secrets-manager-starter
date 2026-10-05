import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState } from '../../../core/vault/vault-state';
import type { SecretDraft, SecretPayload, SecretType, SecretView } from '../../../shared/models/vault.models';
import { SECRET_TYPES } from '../../../shared/vault-types';

/**
 * Editor de secretos con formulario fijo por tipo (ADR-013): sin campos
 * libres. El JSON de payload se arma al guardar y viaja cifrado con
 * AES-256-GCM; el servidor solo ve el envelope. El botón de eliminar
 * pide confirmación explícita (DOMAIN regla 6).
 */
@Component({
  selector: 'app-secret-editor',
  imports: [ReactiveFormsModule],
  templateUrl: './secret-editor.html',
  styleUrl: './secret-editor.css',
})
export class SecretEditor {
  /** Secreto a editar, o null cuando es el modo «nuevo». */
  readonly secret = input<SecretView | null>(null);
  /** Vault activo, necesario para crear. */
  readonly vaultId = input.required<string>();

  readonly created = output<string>();
  readonly saved = output<void>();
  readonly deleted = output<void>();
  readonly cancelled = output<void>();

  protected readonly vault = inject(VaultState);
  protected readonly types = SECRET_TYPES;

  protected readonly type = signal<SecretType>('password');
  protected readonly reveal = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly passwordRequired = signal(false);

  protected readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    favorite: new FormControl(false, { nonNullable: true }),
    folderId: new FormControl('', { nonNullable: true }),
    username: new FormControl('', { nonNullable: true }),
    password: new FormControl('', { nonNullable: true }),
    identifier: new FormControl('', { nonNullable: true }),
    secretValue: new FormControl('', { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    // Rellena el formulario cada vez que cambia el secreto seleccionado
    effect(() => {
      const secret = this.secret();
      this.type.set(secret?.type ?? 'password');
      this.reveal.set(false);
      this.passwordRequired.set(false);
      this.error.set(null);
      this.form.reset({
        title: secret?.title ?? '',
        favorite: secret?.favorite ?? false,
        folderId: secret?.folderId ?? '',
        username: secret?.payload.username ?? '',
        password: secret?.payload.password ?? '',
        identifier: secret?.payload.identifier ?? '',
        secretValue: secret?.payload.secret ?? '',
        notes: secret?.payload.notes ?? '',
      });
    });
  }

  protected onTypeChange(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value as SecretType);
    this.passwordRequired.set(false);
  }

  protected async save(): Promise<void> {
    if (this.saving()) {
      return;
    }
    if (this.form.controls.title.invalid) {
      this.form.controls.title.markAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    if (this.type() === 'password' && !raw.password) {
      this.passwordRequired.set(true);
      return;
    }

    this.saving.set(true);
    this.error.set(null);

    const draft: SecretDraft = {
      title: raw.title.trim(),
      type: this.type(),
      favorite: raw.favorite,
      folderId: raw.folderId || null,
      payload: this.buildPayload(raw),
    };

    try {
      const current = this.secret();
      if (current) {
        await this.vault.updateSecret(current.id, draft);
        this.saved.emit();
      } else {
        const id = await this.vault.createSecret(this.vaultId(), draft);
        this.created.emit(id);
      }
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo guardar el secreto.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const current = this.secret();
    if (!current || this.saving()) {
      return;
    }
    if (!confirm(`¿Eliminar «${current.title}»? Esta acción no se puede deshacer.`)) {
      return;
    }

    this.saving.set(true);
    this.error.set(null);

    try {
      await this.vault.deleteSecret(current.id);
      this.deleted.emit();
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo eliminar el secreto.'));
    } finally {
      this.saving.set(false);
    }
  }

  /** Las 3 formas de payload del ADR-013, según el tipo activo. */
  private buildPayload(raw: {
    username: string;
    password: string;
    identifier: string;
    secretValue: string;
    notes: string;
  }): SecretPayload {
    switch (this.type()) {
      case 'password':
        return { username: raw.username, password: raw.password, notes: raw.notes };
      case 'secure_note':
        return { notes: raw.notes };
      default:
        return { identifier: raw.identifier, secret: raw.secretValue, notes: raw.notes };
    }
  }
}
