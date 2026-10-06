import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { VaultState } from '../../core/vault/vault-state';
import { Security } from './security';

/**
 * /app/security (UX §16): estado real del vault con bloqueo manual,
 * la política de auto-lock y la imposibilidad de recuperación del
 * modelo zero-knowledge, más el acceso a la auditoría. Solo hay
 * acciones que existen de verdad.
 */
describe('Security', () => {
  let vault: {
    status: ReturnType<typeof signal<'locked' | 'unlocked'>>;
    lock: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vault = {
      status: signal<'locked' | 'unlocked'>('unlocked'),
      lock: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [Security],
      providers: [
        provideRouter([]),
        { provide: VaultState, useValue: vault },
        {
          provide: Auth,
          useValue: { status: signal('authenticated'), email: signal('demo@example.com') },
        },
      ],
    });
  });

  it('con el vault desbloqueado informa y permite bloquearlo ahora', () => {
    const fixture = create();

    const text: string = fixture.nativeElement.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Desbloqueado en esta pestaña');
    expect(text).toContain('demo@example.com');
    expect(text).toContain('15 minutos');
    expect(text).toContain('no existe recuperación');

    fixture.nativeElement
      .querySelector('button')
      .dispatchEvent(new Event('click', { bubbles: true }));

    expect(vault.lock).toHaveBeenCalledTimes(1);
  });

  it('con el vault bloqueado no hay botón de bloquear', () => {
    vault.status.set('locked');

    const fixture = create();

    expect(fixture.nativeElement.textContent).toContain('Bloqueado:');
    expect(
      [...fixture.nativeElement.querySelectorAll('button')].some((b) =>
        b.textContent?.includes('Bloquear ahora'),
      ),
    ).toBe(false);
  });

  it('enlaza la auditoría como eventos de seguridad', () => {
    const fixture = create();

    const link = fixture.nativeElement.querySelector('a[href="/app/tools/audit"]');
    expect(link?.textContent).toContain('Ver auditoría');
  });

  function create(): ComponentFixture<Security> {
    const fixture = TestBed.createComponent(Security);
    fixture.detectChanges();
    return fixture;
  }
});
