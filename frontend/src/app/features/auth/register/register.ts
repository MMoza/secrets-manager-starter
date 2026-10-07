import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/auth/auth';
import { VaultState } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';
import { InfoTip } from '../../../shared/ui/info-tip';

/**
 * Creación de cuenta (ADR-018.3): email, Master Password y su
 * confirmación — nada más (UX §19). El material criptográfico lo
 * genera Auth en cliente; aquí solo se valida la forma (política de
 * ≥12 caracteres, ADR-008.7) y se pide confirmación, porque la cuenta
 * no tiene recuperación posible.
 */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, Icon, InfoTip],
  templateUrl: './register.html',
})
export class Register {
  private readonly auth = inject(Auth);
  private readonly vault = inject(VaultState);
  private readonly router = inject(Router);

  protected readonly form = new FormGroup(
    {
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.email],
      }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(12)],
      }),
      confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    {
      validators: (group) =>
        group.value.password === group.value.confirm ? null : { mismatch: true },
    },
  );

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly logoLoaded = signal(false);

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    const { email, password } = this.form.getRawValue();

    try {
      await this.auth.register(email, password);
      // Auto-unlock como en el login (ADR-013): la Master Password está
      // en mano y la envoltura acaba de crearse con ella. Si el
      // desenvuelta fallara, /app mostrará el prompt de unlock.
      await this.vault.unlock(password).catch(() => undefined);
      await this.router.navigate(['/app']);
    } catch (err) {
      this.error.set(this.messageFor(err));
    } finally {
      this.submitting.set(false);
    }
  }

  /** Traduce los errores problem+json del contrato a texto de UI. */
  private messageFor(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Error inesperado. Inténtalo de nuevo.';
    }
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor.';
    }

    const problem = error.error as { title?: string; detail?: string } | null;

    switch (error.status) {
      case 409:
        return 'Ya existe una cuenta con este email. Prueba a iniciar sesión.';
      case 422:
        return problem?.detail ?? 'Revisa los datos del formulario.';
      case 429:
        return problem?.detail ?? 'Demasiados intentos. Espera un momento y vuelve a probar.';
      default:
        return problem?.detail ?? problem?.title ?? 'Error inesperado. Inténtalo de nuevo.';
    }
  }
}
