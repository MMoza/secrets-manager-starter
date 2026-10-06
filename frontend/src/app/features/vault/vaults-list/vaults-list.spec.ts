import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../../../core/auth/auth';
import { VaultState } from '../../../core/vault/vault-state';
import type { VaultView } from '../../../shared/models/vault.models';
import { VaultsList } from './vaults-list';

/**
 * /app/vaults (UX §5): lista con recuentos de metadata por vault,
 * creación de uno nuevo y el prompt de unlock si está bloqueado. El
 * backup ya no vive aquí (es /app/tools/backups) y el flujo de red y
 * crypto real está en vault-state.spec.
 */
describe('VaultsList', () => {
  const STAMP = '2026-10-06T10:00:00+00:00';
  const VAULT_ID = '11111111-2222-4333-8444-555555555555';

  let vault: {
    status: ReturnType<typeof signal<'locked' | 'unlocked'>>;
    vaults: ReturnType<typeof signal<VaultView[]>>;
    stats: ReturnType<typeof signal<Record<string, { secrets: number; folders: number }>>>;
    loadStats: ReturnType<typeof vi.fn>;
    createVault: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vault = {
      status: signal<'locked' | 'unlocked'>('unlocked'),
      vaults: signal<VaultView[]>([
        { id: VAULT_ID, name: 'Trabajo', createdAt: STAMP, updatedAt: STAMP },
      ]),
      stats: signal({ [VAULT_ID]: { secrets: 2, folders: 1 } }),
      loadStats: vi.fn().mockResolvedValue(undefined),
      createVault: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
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

  afterEach(() => vi.restoreAllMocks());

  it('lista cada vault con sus recuentos y la fecha de modificación', () => {
    const fixture = create();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Trabajo');
    expect(text).toContain('2 secretos');
    expect(text).toContain('1 carpeta');
    expect(text).toMatch(/Actualizado \d{2}\/\d{2}\/\d{4}/);
    expect(fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}"]`)).not.toBeNull();
    // Los recuentos salen de metadata, no de datos descifrados
    expect(vault.loadStats).toHaveBeenCalled();
  });

  it('mientras no lleguen los recuentos no se inventan cifras', () => {
    vault.stats.set({});

    const fixture = create();

    const text: string = fixture.nativeElement.textContent;
    expect(text).not.toContain('secretos');
    expect(text).toContain('…');
  });

  it('crear un vault envía el nombre recortado y limpia el formulario', async () => {
    const fixture = create();
    setInput(
      fixture.nativeElement.querySelector('[aria-label="Nombre del nuevo vault"]'),
      '  Personal  ',
    );
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await vi.waitFor(() => expect(vault.createVault).toHaveBeenCalledWith('Personal'));
    expect(fixture.nativeElement.querySelector('[aria-label="Nombre del nuevo vault"]').value).toBe(
      '',
    );
  });

  it('con el vault bloqueado ofrece unlock y esconde la lista', () => {
    vault.status.set('locked');

    const fixture = create();

    expect(fixture.nativeElement.querySelector('#unlock-password')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[aria-label="Nombre del nuevo vault"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Trabajo');
  });

  function create(): ComponentFixture<VaultsList> {
    const fixture = TestBed.createComponent(VaultsList);
    fixture.detectChanges();
    return fixture;
  }

  function setInput(element: HTMLInputElement, value: string): void {
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
});
