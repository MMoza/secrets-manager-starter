import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { errorMessage } from '../../core/http/error-message';
import { VaultState } from '../../core/vault/vault-state';
import { Unlock } from '../auth/unlock/unlock';

/**
 * Panel de entrada tras el login: lista los vaults ya descifrados y
 * permite crear uno. Si el vault está bloqueado (recarga, auto-lock)
 * muestra el prompt de unlock antes que nada (ADR-013).
 */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, ReactiveFormsModule, Unlock, DatePipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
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
