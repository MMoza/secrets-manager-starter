import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AutoLock, INACTIVITY_MS } from './auto-lock';
import { VaultState } from './vault-state';

/**
 * ADR-013 — auto-lock a los 15 minutos de inactividad. El estado del
 * vault se mockea para poder observar cuándo se arma, se reinicia y se
 * dispara el temporizador con relojes simulados.
 */
describe('AutoLock', () => {
  let vault: { status: ReturnType<typeof signal<'locked' | 'unlocked'>>; lock: ReturnType<typeof vi.fn> };
  let autoLock: AutoLock;

  beforeEach(() => {
    vi.useFakeTimers();
    vault = { status: signal<'locked' | 'unlocked'>('locked'), lock: vi.fn() };

    TestBed.configureTestingModule({
      providers: [{ provide: VaultState, useValue: vault }],
    });

    autoLock = TestBed.inject(AutoLock);
    autoLock.start();
    TestBed.flushEffects();
  });

  afterEach(() => {
    autoLock.stop();
    vi.useRealTimers();
  });

  it('desbloqueado y sin actividad, bloquea a los 15 minutos', () => {
    vault.status.set('unlocked');
    TestBed.flushEffects();

    vi.advanceTimersByTime(INACTIVITY_MS - 1);
    expect(vault.lock).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(vault.lock).toHaveBeenCalledTimes(1);
  });

  it('la actividad reinicia la cuenta atrás', () => {
    vault.status.set('unlocked');
    TestBed.flushEffects();

    vi.advanceTimersByTime(14 * 60_000);
    document.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(14 * 60_000);
    expect(vault.lock).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60_000);
    expect(vault.lock).toHaveBeenCalledTimes(1);
  });

  it('estando bloqueado, la actividad no arma el temporizador', () => {
    document.dispatchEvent(new Event('keydown'));

    vi.advanceTimersByTime(INACTIVITY_MS * 2);
    expect(vault.lock).not.toHaveBeenCalled();
  });

  it('al bloquearse se desarma: la actividad posterior no dispara nada', () => {
    vault.status.set('unlocked');
    TestBed.flushEffects();
    vault.status.set('locked');
    TestBed.flushEffects();

    document.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(INACTIVITY_MS * 2);
    expect(vault.lock).not.toHaveBeenCalled();
  });
});
