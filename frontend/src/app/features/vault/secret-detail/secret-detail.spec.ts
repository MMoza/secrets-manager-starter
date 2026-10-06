import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { VaultState } from '../../../core/vault/vault-state';
import type { FolderView, SecretView, VaultView } from '../../../shared/models/vault.models';
import { SecretDetail } from './secret-detail';

const VAULT_ID = '11111111-2222-4333-8444-555555555555';
const SECRET_ID = '22222222-3333-4444-8555-666666666666';
const FOLDER_ID = '33333333-4444-4555-8666-777777777777';
const STAMP = '2026-10-06T10:00:00+00:00';

/** Destino tras eliminar: la lista del vault. */
@Component({ standalone: true, template: '<p data-list="secrets">lista</p>' })
class ListStub {}

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
class Host {}

/**
 * /app/vaults/:vaultId/secrets/:secretId (UX §8): la pantalla de
 * detalle de ADR-013 ahora es una ruta propia. Campos por tipo con
 * enmascarado por defecto, copiar/mostrar, metadata y acciones — la
 * edición vive en `…/edit`, no en un panel lateral gigante.
 */
describe('SecretDetail', () => {
  let fixture: ComponentFixture<Host>;
  let vault: {
    activeVault: ReturnType<typeof signal<VaultView | null>>;
    secrets: ReturnType<typeof signal<SecretView[]>>;
    folders: ReturnType<typeof signal<FolderView[]>>;
    deleteSecret: ReturnType<typeof vi.fn>;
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
        {
          id: SECRET_ID,
          vaultId: VAULT_ID,
          folderId: FOLDER_ID,
          type: 'password',
          favorite: true,
          title: 'GitHub',
          payload: { username: 'ana', password: 's3cr3t', notes: '2FA en el móvil' },
          createdAt: STAMP,
          updatedAt: STAMP,
        },
      ]),
      folders: signal<FolderView[]>([{ id: FOLDER_ID, vaultId: VAULT_ID, name: 'Backend' }]),
      deleteSecret: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'app/vaults/:vaultId/secrets', component: ListStub },
          { path: 'app/vaults/:vaultId/secrets/:secretId', component: SecretDetail },
        ]),
        { provide: VaultState, useValue: vault },
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('pinta los campos por tipo, la metadata y las acciones', async () => {
    const text = await openDetail();

    expect(text).toContain('GitHub');
    expect(text).toContain('Contraseña');
    expect(text).toContain('ana');
    expect(text).toContain('Backend');
    expect(text).toContain('2FA en el móvil');
    expect(text).toContain('••••••••');
    expect(text).not.toContain('s3cr3t');
    expect(
      fixture.nativeElement.querySelector(
        `a[href="/app/vaults/${VAULT_ID}/secrets/${SECRET_ID}/edit"]`,
      ),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('button[aria-label="Mostrar contraseña"]'),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('button[aria-label="Copiar contraseña"]'),
    ).not.toBeNull();
  });

  it('Mostrar revela el password y Copiar lo lleva al portapapeles', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    await openDetail();

    fixture.nativeElement
      .querySelector('button[aria-label="Mostrar contraseña"]')
      .dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('s3cr3t');
    expect(
      fixture.nativeElement.querySelector('button[aria-label="Ocultar contraseña"]'),
    ).not.toBeNull();

    fixture.nativeElement
      .querySelector('button[aria-label="Copiar contraseña"]')
      .dispatchEvent(new Event('click', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith('s3cr3t');
    expect(fixture.nativeElement.textContent).toContain('Copiado al portapapeles.');
  });

  it('Eliminar pide confirmación, borra y vuelve a la lista', async () => {
    const confirmSpy = vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    await openDetail();

    fixture.nativeElement
      .querySelector('.btn-danger')
      .dispatchEvent(new Event('click', { bubbles: true }));

    await vi.waitFor(() => {
      expect(vault.deleteSecret).toHaveBeenCalledWith(SECRET_ID);
      expect(TestBed.inject(Router).url).toBe(`/app/vaults/${VAULT_ID}/secrets`);
    });
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('GitHub'));
  });

  it('un secreto que ya no existe explica el caso y ofrece volver', async () => {
    await openDetail('99999999-0000-4000-8000-000000000000');

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Este secreto ya no está disponible en el vault.');
    expect(
      fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}/secrets"]`),
    ).not.toBeNull();
  });

  /** Monta el host, navega al detalle y devuelve el texto visible. */
  async function openDetail(secretId = SECRET_ID): Promise<string> {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl(`/app/vaults/${VAULT_ID}/secrets/${secretId}`);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement.textContent as string;
  }
});
