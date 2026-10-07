import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { Theme } from '../core/theme/theme';
import { VaultState } from '../core/vault/vault-state';
import { Header } from './header';

/**
 * Topbar (§14) y lock state (§19.3): marca, tema, bloqueo manual y
 * salida. El enlace a la auditoría lo lleva el sidebar (ADR-016.5) y
 * se prueba allí.
 */
describe('Header', () => {
  let authStatus: ReturnType<typeof signal<'authenticated' | 'anonymous'>>;
  let vaultStatus: ReturnType<typeof signal<'locked' | 'unlocked'>>;

  beforeEach(() => {
    authStatus = signal<'authenticated' | 'anonymous'>('authenticated');
    vaultStatus = signal<'locked' | 'unlocked'>('unlocked');
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('mln-theme');

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Auth,
          useValue: {
            status: authStatus,
            email: signal('demo@example.com'),
            logout: vi.fn().mockResolvedValue(undefined),
          },
        },
        { provide: VaultState, useValue: { status: vaultStatus, lock: vi.fn() } },
      ],
    });
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('mln-theme');
  });

  function create(): ComponentFixture<Header> {
    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra la marca mln-vaults con vaults en color de marca', () => {
    const fixture = create();

    const brand = fixture.nativeElement.querySelector('.brand');
    expect(brand?.textContent).toContain('mln-vaults');
    expect(brand?.querySelector('.brand-vaults')).not.toBeNull();
    expect(brand?.querySelector('.brand-mln')).not.toBeNull();
  });

  it('con el vault desbloqueado ofrece bloquearlo', () => {
    const fixture = create();

    expect(fixture.nativeElement.querySelector('[title="Bloquear el vault ahora"]')).not.toBeNull();
  });

  it('con el vault bloqueado muestra el estado y no el botón', () => {
    vaultStatus.set('locked');

    const fixture = create();

    expect(fixture.nativeElement.querySelector('[title="Bloquear el vault ahora"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Bloqueado');
  });

  it('el wordmark gráfico aparece cuando su fichero carga', () => {
    const fixture = create();
    const brand = fixture.nativeElement.querySelector('.brand');
    const img = brand.querySelector('img.brand-logo');

    expect(img).not.toBeNull();
    expect(img.hasAttribute('hidden')).toBe(true);
    expect(brand.querySelector('.brand-vaults')).not.toBeNull();

    img.dispatchEvent(new Event('load'));
    fixture.detectChanges();

    expect(img.hasAttribute('hidden')).toBe(false);
    expect(brand.querySelector('.brand-vaults')).toBeNull();
  });

  it('sin sesión solo quedan entrar y registrarse', () => {
    authStatus.set('anonymous');

    const fixture = create();

    expect(fixture.nativeElement.querySelector('a[href="/login"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/register"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.brand').getAttribute('href')).toBe('/');
    expect(fixture.nativeElement.textContent).not.toContain('demo@example.com');
  });

  it('el toggle de tema cambia data-theme y lo persiste', () => {
    const fixture = create();

    fixture.nativeElement.querySelector('[aria-label="Cambiar al tema claro"]').click();

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('mln-theme')).toBe('light');
    expect(TestBed.inject(Theme).theme()).toBe('light');
  });
});
