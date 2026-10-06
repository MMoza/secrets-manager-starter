import { Component, computed, signal } from '@angular/core';
import {
  DEFAULT_GENERATOR_OPTIONS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  generatePassword,
} from '../../../core/generator/generate-password';
import { Icon } from '../../../shared/ui/icon';

/**
 * Ruta /app/tools/password-generator (UX §13): generador independiente
 * de cualquier vault y de crear un secreto. Misma mecánica que el
 * generador embebido en el editor (ADR-015): 100% cliente con
 * crypto.getRandomValues, selección sin sesgo y al menos un carácter
 * de cada clase activa.
 */
@Component({
  selector: 'app-password-generator',
  imports: [Icon],
  templateUrl: './password-generator.html',
  styleUrl: './password-generator.css',
})
export class PasswordGenerator {
  protected readonly minLength = MIN_PASSWORD_LENGTH;
  protected readonly maxLength = MAX_PASSWORD_LENGTH;

  protected readonly length = signal(DEFAULT_GENERATOR_OPTIONS.length);
  protected readonly lower = signal(DEFAULT_GENERATOR_OPTIONS.lower);
  protected readonly upper = signal(DEFAULT_GENERATOR_OPTIONS.upper);
  protected readonly digits = signal(DEFAULT_GENERATOR_OPTIONS.digits);
  protected readonly symbols = signal(DEFAULT_GENERATOR_OPTIONS.symbols);
  protected readonly excludeAmbiguous = signal(DEFAULT_GENERATOR_OPTIONS.excludeAmbiguous);

  protected readonly value = signal('');
  protected readonly copied = signal(false);

  /** «Generar» solo con alguna clase activa y longitud dentro del rango. */
  protected readonly ready = computed(
    () =>
      (this.lower() || this.upper() || this.digits() || this.symbols()) &&
      this.length() >= MIN_PASSWORD_LENGTH &&
      this.length() <= MAX_PASSWORD_LENGTH,
  );

  protected onGenerate(): void {
    if (!this.ready()) {
      return;
    }

    this.value.set(
      generatePassword({
        length: this.length(),
        lower: this.lower(),
        upper: this.upper(),
        digits: this.digits(),
        symbols: this.symbols(),
        excludeAmbiguous: this.excludeAmbiguous(),
      }),
    );
    this.copied.set(false);
  }

  protected async onCopy(): Promise<void> {
    const value = this.value();
    if (!value || !navigator.clipboard) {
      return;
    }

    await navigator.clipboard.writeText(value);
    this.copied.set(true);
  }

  /** Lectura del slider de longitud (input nativo, sin formularios). */
  protected toNumber(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }
}
