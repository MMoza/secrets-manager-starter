import { Service, effect, inject } from '@angular/core';
import { VaultState } from './vault-state';

/** Inactividad máxima con el vault desbloqueado (ADR-013). */
export const INACTIVITY_MS = 15 * 60_000;

/**
 * Bloquea el vault tras 15 minutos sin actividad del usuario (ADR-013).
 * Solo corre mientras el vault está desbloqueado: el efecto arma y
 * desarma el temporizador según el estado de VaultState, y cualquier
 * interacción (ratón, teclado, rueda, táctil) lo reinicia. Al saltar,
 * VaultState.lock() limpia la clave y los datos descifrados.
 *
 * La sesión HTTP no se toca: si el usuario vuelve a entrar, el unlock
 * pide la Master Password de nuevo.
 */
@Service()
export class AutoLock {
  private readonly vault = inject(VaultState);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

  constructor() {
    effect(() => {
      if (this.vault.status() === 'unlocked') {
        this.arm();
      } else {
        this.disarm();
      }
    });
  }

  /** Escucha la actividad del documento. Lo lanza provideAppInitializer. */
  start(): void {
    for (const event of this.events) {
      document.addEventListener(event, this.onActivity, { passive: true });
    }
  }

  /** Para de escuchar y cancela el temporizador (usado por los tests). */
  stop(): void {
    for (const event of this.events) {
      document.removeEventListener(event, this.onActivity);
    }
    this.disarm();
  }

  /** Solo reinicia si hay un temporizador vivo: si está bloqueado, no arma. */
  private readonly onActivity = (): void => {
    if (this.timer !== null) {
      this.arm();
    }
  };

  private arm(): void {
    this.disarm();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.vault.lock();
    }, INACTIVITY_MS);
  }

  private disarm(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
