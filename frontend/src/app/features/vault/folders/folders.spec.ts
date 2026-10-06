import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { VaultState } from '../../../core/vault/vault-state';
import type { FolderView, SecretView, VaultView } from '../../../shared/models/vault.models';
import { Folders } from './folders';

const VAULT_ID = '11111111-2222-4333-8444-555555555555';
const FOLDER_ID = '33333333-4444-4555-8666-777777777777';
const STAMP = '2026-10-06T10:00:00+00:00';

/**
 * /app/vaults/:vaultId/folders (UX §9): gestión de carpetas con sus
 * recuentos, creación, renombrado en línea y borrado con confirmación
 * (DOMAIN regla 6 — el borrado no destruye los secretos).
 */
describe('Folders', () => {
  let fixture: ComponentFixture<Folders>;
  let vault: {
    activeVault: ReturnType<typeof signal<VaultView | null>>;
    folders: ReturnType<typeof signal<FolderView[]>>;
    secrets: ReturnType<typeof signal<SecretView[]>>;
    createFolder: ReturnType<typeof vi.fn>;
    renameFolder: ReturnType<typeof vi.fn>;
    deleteFolder: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vault = {
      activeVault: signal<VaultView | null>({
        id: VAULT_ID,
        name: 'Trabajo',
        createdAt: STAMP,
        updatedAt: STAMP,
      }),
      folders: signal<FolderView[]>([{ id: FOLDER_ID, vaultId: VAULT_ID, name: 'Backend' }]),
      secrets: signal<SecretView[]>([
        makeSecret('aaaaaaaa-0000-4000-8000-000000000001'),
        makeSecret('aaaaaaaa-0000-4000-8000-000000000002'),
        makeSecret('aaaaaaaa-0000-4000-8000-000000000003', null),
      ]),
      createFolder: vi.fn().mockResolvedValue(undefined),
      renameFolder: vi.fn().mockResolvedValue(undefined),
      deleteFolder: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: VaultState, useValue: vault }],
    });

    fixture = TestBed.createComponent(Folders);
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  it('lista las carpetas con el recuento de sus secretos', () => {
    const row: HTMLElement = fixture.nativeElement.querySelector('.folder-row');

    expect(row.textContent).toContain('Backend');
    expect(row.querySelector('.count')?.textContent?.trim()).toBe('2');
    expect(fixture.nativeElement.textContent).toContain('1 carpeta');
  });

  it('crea una carpeta desde el formulario y limpia el input', async () => {
    setInput('.new-folder input', 'Frontend');
    submit();

    expect(vault.createFolder).toHaveBeenCalledWith(VAULT_ID, 'Frontend');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(vault.createFolder).toHaveBeenCalledTimes(1);
    expect(
      (fixture.nativeElement.querySelector('.new-folder input') as HTMLInputElement).value,
    ).toBe('');
  });

  it('renombra en línea con Enter', async () => {
    clickByAriaLabel('Renombrar carpeta');
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.rename-input');
    expect(input.value).toBe('Backend');

    input.value = 'Infra';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));

    expect(vault.renameFolder).toHaveBeenCalledWith(FOLDER_ID, 'Infra');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.rename-input')).toBeNull();
  });

  it('borra solo con confirmación', async () => {
    const confirmSpy = vi
      .spyOn(globalThis, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);

    clickByAriaLabel('Eliminar carpeta');
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(vault.deleteFolder).not.toHaveBeenCalled();

    clickByAriaLabel('Eliminar carpeta');
    expect(vault.deleteFolder).toHaveBeenCalledWith(FOLDER_ID);
  });

  function makeSecret(id: string, folderId: string | null = FOLDER_ID): SecretView {
    return {
      id,
      vaultId: VAULT_ID,
      folderId,
      type: 'password',
      favorite: false,
      title: 'Secreto',
      payload: { username: 'ana', password: 's3cr3t' },
      createdAt: STAMP,
      updatedAt: STAMP,
    };
  }

  function setInput(selector: string, value: string): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector(selector);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }

  function submit(): void {
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  function clickByAriaLabel(label: string): void {
    fixture.nativeElement
      .querySelector(`button[aria-label="${label}"]`)
      .dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();
  }
});
