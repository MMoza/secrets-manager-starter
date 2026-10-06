import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage } from '../../../core/http/error-message';
import { VaultState } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';

/**
 * Prompt de desbloqueo del vault (ADR-013): pide la Master Password y
 * hace el unlock 100% local (derive + unwrap, sin llamada al servidor).
 * Se usa en /app y en el contexto de vault cuando el estado está bloqueado.
 */
@Component({
  selector: 'app-unlock',
  imports: [ReactiveFormsModule, Icon],
  templateUrl: './unlock.html',
})
export class Unlock {
  protected readonly vault = inject(VaultState);

  protected readonly form = new FormGroup({
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      this.form.controls.password.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    try {
      await this.vault.unlock(this.form.controls.password.value);
      this.form.reset({ password: '' });
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo desbloquear el vault.'));
    } finally {
      this.submitting.set(false);
    }
  }
}
