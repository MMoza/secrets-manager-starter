import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { VaultState } from '../../../core/vault/vault-state';
import type { FolderView, SecretView, VaultView } from '../../../shared/models/vault.models';
import { SecretForm } from './secret-form';

const VAULT_ID = '11111111-2222-4333-8444-555555555555';
const SECRET_ID = '22222222-3333-4444-8555-666666666666';
const NEW_ID = '99999999-0000-4000-8000-000000000099';
const STAMP = '2026-10-06T10:00:00+00:00';

/** Destinos a los que el formulario navega con su router. */
@Component({ standalone: true, template: '<p data-list="secrets">lista</p>' })
class ListStub {}

@Component({ standalone: true, template: '<p data-detail="secret">detalle</p>' })
class DetailStub {}

@Component({ standalone: true, imports: [RouterOutlet], template: '<router-outlet />' })
class Host {}

/**
 * `…/secrets/new` y `…/secrets/:secretId/edit` (UX §8): el envoltorio
 * decide el modo por `route.data` y convierte los outputs del editor
 * en navegación — creado y guardado al detalle, cancelar y borrar de
 * vuelta donde corresponda.
 */
describe('SecretForm', () => {
  let fixture: ComponentFixture<Host>;
  let vault: {
    activeVault: ReturnType<typeof signal<VaultView | null>>;
    secrets: ReturnType<typeof signal<SecretView[]>>;
    folders: ReturnType<typeof signal<FolderView[]>>;
    createSecret: ReturnType<typeof vi.fn>;
    updateSecret: ReturnType<typeof vi.fn>;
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
      createSecret: vi.fn().mockResolvedValue(NEW_ID),
      updateSecret: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'app/vaults/:vaultId/secrets/new',
            data: { mode: 'new' },
            component: SecretForm,
          },
          {
            path: 'app/vaults/:vaultId/secrets/:secretId/edit',
            data: { mode: 'edit' },
            component: SecretForm,
          },
          { path: 'app/vaults/:vaultId/secrets/:secretId', component: DetailStub },
          { path: 'app/vaults/:vaultId/secrets', component: ListStub },
        ]),
        { provide: VaultState, useValue: vault },
      ],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('«Nuevo»: guarda el secreto y lleva a su detalle', async () => {
    await goto(`/app/vaults/${VAULT_ID}/secrets/new`);

    setInput('#secret-title', 'Correo personal');
    setInput('#secret-password', 'una-clave-larga');
    submit();

    await vi.waitFor(() => {
      expect(vault.createSecret).toHaveBeenCalledWith(
        VAULT_ID,
        expect.objectContaining({ title: 'Correo personal', type: 'password' }),
      );
      expect(TestBed.inject(Router).url).toBe(`/app/vaults/${VAULT_ID}/secrets/${NEW_ID}`);
    });
  });

  it('«Nuevo»: cancelar vuelve a la lista del vault', async () => {
    await goto(`/app/vaults/${VAULT_ID}/secrets/new`);

    clickButton('Cancelar');

    await vi.waitFor(() => {
      expect(TestBed.inject(Router).url).toBe(`/app/vaults/${VAULT_ID}/secrets`);
    });
    expect(vault.createSecret).not.toHaveBeenCalled();
  });

  it('«editar»: precarga el secreto y al guardar vuelve al detalle', async () => {
    await goto(`/app/vaults/${VAULT_ID}/secrets/${SECRET_ID}/edit`);

    const title: HTMLInputElement = fixture.nativeElement.querySelector('#secret-title');
    expect(title.value).toBe('GitHub');

    setInput('#secret-title', 'GitHub (trabajo)');
    submit();

    await vi.waitFor(() => {
      expect(vault.updateSecret).toHaveBeenCalledWith(
        SECRET_ID,
        expect.objectContaining({ title: 'GitHub (trabajo)' }),
      );
      expect(TestBed.inject(Router).url).toBe(`/app/vaults/${VAULT_ID}/secrets/${SECRET_ID}`);
    });
  });

  it('«editar» un secreto ya borrado avisa y permite volver', async () => {
    await goto(`/app/vaults/${VAULT_ID}/secrets/00000000-0000-4000-8000-000000000000/edit`);

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Este secreto ya no está disponible en el vault.');
    expect(
      fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}/secrets"]`),
    ).not.toBeNull();
  });

  async function goto(url: string): Promise<void> {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    TestBed.flushEffects();
    fixture.detectChanges();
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

  function clickButton(label: string): void {
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === label,
    ) as HTMLButtonElement;
    button.dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();
  }
});
