import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { VaultState } from '../../../core/vault/vault-state';
import type { FolderView, SecretView, VaultView } from '../../../shared/models/vault.models';
import { SecretsList } from './secrets-list';

const VAULT_ID = '11111111-2222-4333-8444-555555555555';
const FOLDER_ID = '33333333-4444-4555-8666-777777777777';
const STAMP = '2026-10-06T10:00:00+00:00';

function secret(overrides: Partial<SecretView> & { id: string }): SecretView {
  return {
    vaultId: VAULT_ID,
    folderId: null,
    type: 'password',
    favorite: false,
    title: 'Secreto',
    payload: { username: 'ana', password: 's3cr3t' },
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

/**
 * /app/vaults/:vaultId/secrets (UX §7): lista con enlaces al detalle,
 * buscador, filtro de carpeta y favoritos — todo sobre los datos ya
 * descifrados en memoria, sin tocar la red.
 */
describe('SecretsList', () => {
  let fixture: ComponentFixture<SecretsList>;
  let vault: {
    activeVault: ReturnType<typeof signal<VaultView | null>>;
    secrets: ReturnType<typeof signal<SecretView[]>>;
    folders: ReturnType<typeof signal<FolderView[]>>;
  };

  beforeEach(() => {
    vault = {
      activeVault: signal<VaultView | null>({
        id: VAULT_ID,
        name: 'Trabajo',
        createdAt: STAMP,
        updatedAt: STAMP,
      }),
      secrets: signal<SecretView[]>([
        secret({ id: 'aaaaaaaa-0000-4000-8000-000000000001', title: 'GitHub', favorite: true }),
        secret({
          id: 'aaaaaaaa-0000-4000-8000-000000000002',
          title: 'API de Stripe',
          type: 'api_key',
          folderId: FOLDER_ID,
          payload: { identifier: 'sk_live', secret: 'sk_123' },
        }),
      ]),
      folders: signal<FolderView[]>([{ id: FOLDER_ID, vaultId: VAULT_ID, name: 'Backend' }]),
    };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: VaultState, useValue: vault }],
    });

    fixture = TestBed.createComponent(SecretsList);
    fixture.detectChanges();
  });

  it('lista cada secreto con su tipo y lo enlaza a su detalle', () => {
    expect(fixture.nativeElement.textContent).toContain('GitHub');
    expect(fixture.nativeElement.textContent).toContain('API de Stripe');
    expect(fixture.nativeElement.textContent).toContain('Contraseña');
    expect(fixture.nativeElement.textContent).toContain('API key');
    expect(
      fixture.nativeElement.querySelector(
        `a[href="/app/vaults/${VAULT_ID}/secrets/aaaaaaaa-0000-4000-8000-000000000001"]`,
      ),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}/secrets/new"]`),
    ).not.toBeNull();
  });

  it('el buscador filtra sobre lo descifrado y explica el vacío', () => {
    setInput('input[type="search"]', 'stripe');

    expect(fixture.nativeElement.textContent).toContain('API de Stripe');
    expect(fixture.nativeElement.textContent).not.toContain('GitHub');

    setInput('input[type="search"]', 'nada-que-ver');
    expect(fixture.nativeElement.textContent).toContain(
      'Ningún secreto coincide con el filtro actual.',
    );
  });

  it('el filtro de carpeta y el de favoritos acotan la lista', () => {
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#folder-filter');
    select.value = FOLDER_ID;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('API de Stripe');
    expect(fixture.nativeElement.textContent).not.toContain('GitHub');

    select.value = '';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    fixture.nativeElement
      .querySelector('button[title="Solo favoritos"]')
      .dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('GitHub');
    expect(fixture.nativeElement.textContent).not.toContain('API de Stripe');
  });

  function setInput(selector: string, value: string): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector(selector);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }
});
