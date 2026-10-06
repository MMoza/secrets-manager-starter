import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  DEFAULT_GENERATOR_OPTIONS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  generatePassword,
} from '../../../core/generator/generate-password';
import { errorMessage } from '../../../core/http/error-message';
import {
  generateTotp,
  parseTotpValue,
  serializeTotp,
  totpRemaining,
  verifyTotp,
} from '../../../core/totp/totp';
import { VaultState } from '../../../core/vault/vault-state';
import type {
  SecretDraft,
  SecretPayload,
  SecretType,
  SecretView,
} from '../../../shared/models/vault.models';
import { Icon } from '../../../shared/ui/icon';
import { SECRET_TYPES } from '../../../shared/vault-types';

/**
 * Editor de secretos con formulario fijo por tipo (ADR-013): sin campos
 * libres. El JSON de payload se arma al guardar y viaja cifrado con
 * AES-256-GCM; el servidor solo ve el envelope. El botón de eliminar
 * pide confirmación explícita (DOMAIN regla 6). El generador de
 * contraseñas (ADR-015) vive dentro del campo de contraseña: todo local,
 * con crypto.getRandomValues. Los códigos TOTP (ADR-015) se muestran y
 * verifican solo aquí: el secreto va como campo opcional `totp` dentro
 * del payload cifrado y jamás sale del navegador.
 */
@Component({
  selector: 'app-secret-editor',
  imports: [ReactiveFormsModule, Icon],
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

  // Generador (ADR-015): opciones en memoria con los defaults del ADR —
  // longitud 20, todas las clases, ambiguos incluidos
  protected readonly genLength = signal(DEFAULT_GENERATOR_OPTIONS.length);
  protected readonly genLower = signal(DEFAULT_GENERATOR_OPTIONS.lower);
  protected readonly genUpper = signal(DEFAULT_GENERATOR_OPTIONS.upper);
  protected readonly genDigits = signal(DEFAULT_GENERATOR_OPTIONS.digits);
  protected readonly genSymbols = signal(DEFAULT_GENERATOR_OPTIONS.symbols);
  protected readonly genExclude = signal(DEFAULT_GENERATOR_OPTIONS.excludeAmbiguous);
  protected readonly copied = signal(false);

  /** «Generar» solo con alguna clase activa y longitud dentro del rango. */
  protected readonly generatorReady = computed(
    () =>
      (this.genLower() || this.genUpper() || this.genDigits() || this.genSymbols()) &&
      this.genLength() >= MIN_PASSWORD_LENGTH &&
      this.genLength() <= MAX_PASSWORD_LENGTH,
  );

  // TOTP (ADR-015): el valor que viaja en el payload — base32 suelto o
  // URI otpauth normalizada (string mixto) — y el estado de la UI, que
  // nunca persiste: lo que se pega, el código de la cuenta atrás y el
  // veredicto de «Verificar» son feedback de UI, no datos
  protected readonly totpValue = signal('');
  protected readonly totpInput = signal('');
  protected readonly totpError = signal<string | null>(null);
  protected readonly totpCode = signal('');
  protected readonly totpCountdown = signal(0);
  protected readonly totpVerifyInput = signal('');
  protected readonly totpVerdict = signal<'ok' | 'bad' | null>(null);
  /** Contador del periodo mostrado: regenera el código solo al cambiar. */
  private totpCounter = -1;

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
      this.resetTotpUi(secret?.payload.totp ?? '');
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

    // Código + cuenta atrás de 1 s mientras haya TOTP configurado
    effect((onCleanup) => {
      const value = this.totpValue();
      if (!value) {
        this.totpCode.set('');
        this.totpCountdown.set(0);
        this.totpCounter = -1;
        return;
      }

      void this.refreshTotp(value);
      const timer = setInterval(() => void this.refreshTotp(value), 1000);
      onCleanup(() => clearInterval(timer));
    });
  }

  protected onTypeChange(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value as SecretType);
    this.passwordRequired.set(false);
  }

  protected onGeneratorLength(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(value)) {
      this.genLength.set(value);
    }
  }

  /** Rellena el campo de contraseña con una contraseña nueva, local. */
  protected onGenerate(): void {
    this.form.controls.password.setValue(
      generatePassword({
        length: this.genLength(),
        lower: this.genLower(),
        upper: this.genUpper(),
        digits: this.genDigits(),
        symbols: this.genSymbols(),
        excludeAmbiguous: this.genExclude(),
      }),
    );
    this.copied.set(false);
  }

  protected async onCopy(): Promise<void> {
    const value = this.form.controls.password.value;
    if (!value || !navigator.clipboard) {
      return;
    }

    await navigator.clipboard.writeText(value);
    this.copied.set(true);
  }

  protected onTotpInput(event: Event): void {
    this.totpInput.set((event.target as HTMLInputElement).value);
  }

  protected onTotpVerifyInput(event: Event): void {
    this.totpVerifyInput.set((event.target as HTMLInputElement).value);
  }

  /** Configure: valida lo pegado y guarda la forma normalizada en el payload. */
  protected onTotpConfigure(): void {
    try {
      const settings = parseTotpValue(this.totpInput());
      this.totpValue.set(serializeTotp(settings));
      this.totpInput.set('');
      this.totpError.set(null);
      this.totpVerdict.set(null);
      this.totpVerifyInput.set('');
    } catch (error) {
      this.totpError.set(error instanceof Error ? error.message : 'Secreto TOTP no válido.');
    }
  }

  protected onTotpRemove(): void {
    this.resetTotpUi('');
  }

  /** Verify: feedback de UI contra la ventana ±1; no se persiste nada. */
  protected async onTotpVerify(): Promise<void> {
    try {
      const settings = parseTotpValue(this.totpValue());
      this.totpVerdict.set((await verifyTotp(this.totpVerifyInput(), settings)) ? 'ok' : 'bad');
    } catch {
      this.totpVerdict.set('bad');
    }
  }

  /** Cuenta atrás y código (solo se rehace el HMAC al cambiar de periodo). */
  private async refreshTotp(value: string): Promise<void> {
    try {
      const settings = parseTotpValue(value);
      this.totpCountdown.set(totpRemaining(settings.period));

      const counter = Math.floor(Date.now() / 1000 / settings.period);
      if (counter !== this.totpCounter) {
        this.totpCounter = counter;
        const code = await generateTotp(settings);
        if (counter === this.totpCounter) {
          this.totpCode.set(code);
        }
      }
    } catch {
      // Valor guardado irreconocible: se muestra vacío, no rompe nada
      this.totpCode.set('');
      this.totpCountdown.set(0);
    }
  }

  private resetTotpUi(value: string): void {
    this.totpValue.set(value);
    this.totpInput.set('');
    this.totpError.set(null);
    this.totpCode.set('');
    this.totpCountdown.set(0);
    this.totpVerifyInput.set('');
    this.totpVerdict.set(null);
    this.totpCounter = -1;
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
    const base: SecretPayload = (() => {
      switch (this.type()) {
        case 'password':
          return { username: raw.username, password: raw.password, notes: raw.notes };
        case 'secure_note':
          return { notes: raw.notes };
        default:
          return { identifier: raw.identifier, secret: raw.secretValue, notes: raw.notes };
      }
    })();

    // Campo opcional `totp` (enmienda de ADR-015 en ADR-013): viaja
    // dentro del ciphertext como el resto del payload
    const totp = this.totpValue();

    return totp ? { ...base, totp } : base;
  }
}
