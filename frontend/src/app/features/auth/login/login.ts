import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../../core/auth/auth';
import { VaultState } from '../../../core/vault/vault-state';
import { Icon } from '../../../shared/ui/icon';
import { InfoTip } from '../../../shared/ui/info-tip';

/**
 * Formulario de login con Reactive Forms: dos pasos ocultos para el
 * usuario (prelogin → derivación en cliente → login). Solo maneja la
 * petición y la traducción de errores; el estado de sesión es de Auth.
 */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Icon, InfoTip],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly vault = inject(VaultState);
  private readonly router = inject(Router);

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  /** El wordmark gráfico solo aparece cuando su fichero carga (ADR-018.6). */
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
      await this.auth.login(email, password);
      // Auto-unlock tras login (ADR-013): la Master Password está en
      // mano y no se guarda; se deriva la Vault Key en este acto. Si el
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
      case 404:
        return 'No existe ninguna cuenta con este email.';
      case 401:
        return 'Email o contraseña incorrectos.';
      case 429:
        return problem?.detail ?? 'Demasiados intentos. Espera un momento y vuelve a probar.';
      default:
        return problem?.detail ?? problem?.title ?? 'Error inesperado. Inténtalo de nuevo.';
    }
  }
}
