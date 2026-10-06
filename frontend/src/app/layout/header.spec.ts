import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { VaultState } from '../core/vault/vault-state';
import { Header } from './header';

/**
 * ADR-016.5: la cabecera enlaza a /audit con la sesión abierta (no
 * exige unlock — la auditoría es metadata del servidor, ADR-016).
 */
describe('Header', () => {
  let authStatus: ReturnType<typeof signal<'authenticated' | 'anonymous'>>;

  beforeEach(() => {
    authStatus = signal<'authenticated' | 'anonymous'>('authenticated');

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Auth,
          useValue: { status: authStatus, email: signal('demo@example.com'), logout: vi.fn().mockResolvedValue(undefined) },
        },
        { provide: VaultState, useValue: { status: signal('locked'), lock: vi.fn() } },
      ],
    });
  });

  function create(): ComponentFixture<Header> {
    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    return fixture;
  }

  it('con sesión abierta muestra el enlace a Auditoría', () => {
    const fixture = create();

    const link = fixture.nativeElement.querySelector('a[href="/audit"]');
    expect(link?.textContent).toContain('Auditoría');
  });

  it('sin sesión no hay enlace de auditoría', () => {
    authStatus.set('anonymous');

    const fixture = create();

    expect(fixture.nativeElement.querySelector('a[href="/audit"]')).toBeNull();
  });
});
