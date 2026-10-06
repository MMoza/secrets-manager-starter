import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { VaultState } from '../core/vault/vault-state';
import type { VaultView } from '../shared/models/vault.models';
import { Sidebar } from './sidebar';

/**
 * ADR-016.5: la auditoría se enlaza con la sesión abierta (no exige
 * unlock — la auditoría es metadata del servidor). El sidebar es quien
 * la enlaza, junto a los vaults de la sesión.
 */
describe('Sidebar', () => {
  let authStatus: ReturnType<typeof signal<'authenticated' | 'anonymous'>>;
  let vaults: ReturnType<typeof signal<VaultView[]>>;

  beforeEach(() => {
    authStatus = signal<'authenticated' | 'anonymous'>('authenticated');
    vaults = signal<VaultView[]>([]);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Auth,
          useValue: { status: authStatus, email: signal('demo@example.com') },
        },
        { provide: VaultState, useValue: { status: signal('unlocked'), vaults, lock: vi.fn() } },
      ],
    });
  });

  function create(): ComponentFixture<Sidebar> {
    const fixture = TestBed.createComponent(Sidebar);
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

  it('lista los vaults de la sesión como destinos', () => {
    vaults.set([
      { id: '11111111-2222-4333-8444-555555555555', name: 'Trabajo', createdAt: '', updatedAt: '' },
    ]);

    const fixture = create();

    const link = fixture.nativeElement.querySelector(
      'a[href="/vault/11111111-2222-4333-8444-555555555555"]',
    );
    expect(link?.textContent).toContain('Trabajo');
  });
});
