import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { VaultState } from '../../../core/vault/vault-state';
import type { FolderView, SecretView, VaultView } from '../../../shared/models/vault.models';
import { VaultLayout } from './vault-layout';

const VAULT_ID = '11111111-2222-4333-8444-555555555555';
const SECRET_ID = '22222222-3333-4444-8555-666666666666';
const STAMP = '2026-10-06T10:00:00+00:00';

/** Outlet de verdad para que el layout monte sus rutas hijas. */
@Component({ standalone: true, template: '<p data-child="secrets">lista de secretos</p>' })
class SecretsStub {}

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
class Host {}

/**
 * Contexto de vault (UX §6, ADR-017) tal y como lo ve quien navega:
 * abre el vault de la ruta, pinta nombre + pestañas + la hija activa,
 * ofrece unlock si está bloqueado y reaparece con un error reintenable
 * si la carga falla.
 */
describe('VaultLayout', () => {
  let vault: {
    status: ReturnType<typeof signal<'locked' | 'unlocked'>>;
    activeVault: ReturnType<typeof signal<VaultView | null>>;
    secrets: ReturnType<typeof signal<SecretView[]>>;
    folders: ReturnType<typeof signal<FolderView[]>>;
    openVault: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    const activeVault = signal<VaultView | null>(null);
    vault = {
      status: signal<'locked' | 'unlocked'>('unlocked'),
      activeVault,
      secrets: signal<SecretView[]>([
        {
          id: SECRET_ID,
          vaultId: VAULT_ID,
          folderId: null,
          type: 'password',
          favorite: false,
          title: 'GitHub',
          payload: { username: 'ana', password: 's3cr3t' },
          createdAt: STAMP,
          updatedAt: STAMP,
        },
      ]),
      folders: signal<FolderView[]>([]),
      openVault: vi.fn().mockImplementation(async (id: string) => {
        activeVault.set({ id, name: 'Trabajo', createdAt: STAMP, updatedAt: STAMP });
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'app/vaults/:vaultId',
            component: VaultLayout,
            children: [
              { path: '', pathMatch: 'full', redirectTo: 'secrets' },
              { path: 'secrets', component: SecretsStub },
            ],
          },
        ]),
        { provide: VaultState, useValue: vault },
      ],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('con el vault bloqueado solo ofrece el unlock', async () => {
    vault.status.set('locked');

    const fixture = await goto();

    expect(fixture.nativeElement.querySelector('#unlock-password')).not.toBeNull();
    expect(vault.openVault).not.toHaveBeenCalled();
  });

  it('abre el vault de la ruta y muestra pestañas con su hija activa', async () => {
    const fixture = await goto();

    await vi.waitFor(() => {
      settle(fixture);
      expect(vault.openVault).toHaveBeenCalledWith(VAULT_ID);
    });

    settle(fixture);
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Trabajo');
    expect(text).toContain('1 secreto');
    expect(
      fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}/secrets"]`),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}/folders"]`),
    ).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-child]')).not.toBeNull();
  });

  it('si la carga falla deja aviso reintenable y al reintentar entra', async () => {
    vault.openVault.mockRejectedValueOnce(new Error('boom'));

    const fixture = await goto();
    await vi.waitFor(() => {
      settle(fixture);
      expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    });
    expect(fixture.nativeElement.textContent).toContain('No se pudo abrir el vault.');
    expect(fixture.nativeElement.textContent).toContain('Reintentar');

    fixture.nativeElement
      .querySelector('.retry')
      .dispatchEvent(new Event('click', { bubbles: true }));

    await vi.waitFor(() => {
      settle(fixture);
      expect(fixture.nativeElement.querySelector('[data-child]')).not.toBeNull();
    });
    expect(vault.openVault).toHaveBeenCalledTimes(2);
  });

  /** Crea el host, navega a la ruta del layout y deja todo pintado. */
  async function goto(): Promise<ComponentFixture<Host>> {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    await TestBed.inject(Router).navigateByUrl(`/app/vaults/${VAULT_ID}`);
    settle(fixture);
    await fixture.whenStable();
    settle(fixture);
    return fixture;
  }

  /** Efectos Angular + pintado: los effects corren fuera del CD puro. */
  function settle(fixture: ComponentFixture<Host>): void {
    TestBed.flushEffects();
    fixture.detectChanges();
  }
});
