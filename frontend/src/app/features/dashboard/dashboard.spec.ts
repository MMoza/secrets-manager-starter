import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { MAX_BACKUP_BYTES, buildBackup, serializeBackup } from '../../core/backup/backup';
import { VaultState } from '../../core/vault/vault-state';
import type { VaultView } from '../../shared/models/vault.models';
import { Dashboard } from './dashboard';

/**
 * ADR-015.3 por DOM: la advertencia «en claro», la descarga manual con
 * a[download], la validación del archivo de importación con sus errores
 * claros y el progreso «n de m». VaultState va mockeado: el flujo real
 * de red y crypto ya está en vault-state.spec.
 */
describe('Dashboard — backup', () => {
  const STAMP = '2026-10-06T10:00:00+00:00';

  let vault: {
    status: ReturnType<typeof signal<'locked' | 'unlocked'>>;
    vaults: ReturnType<typeof signal<VaultView[]>>;
    createVault: ReturnType<typeof vi.fn>;
    exportBackup: ReturnType<typeof vi.fn>;
    importBackup: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vault = {
      status: signal<'locked' | 'unlocked'>('unlocked'),
      vaults: signal<VaultView[]>([
        {
          id: '11111111-2222-4333-8444-555555555555',
          name: 'Trabajo',
          createdAt: STAMP,
          updatedAt: STAMP,
        },
      ]),
      createVault: vi.fn().mockResolvedValue(undefined),
      exportBackup: vi.fn().mockResolvedValue(buildBackup([])),
      importBackup: vi.fn().mockResolvedValue({ vaults: 1, folders: 1, secrets: 2 }),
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

  it('muestra la advertencia de «en claro» y los dos controles', () => {
    const fixture = create();

    expect(fixture.nativeElement.textContent).toContain('secretos en claro');
    expect(fixture.nativeElement.querySelector('#export-backup')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#import-backup')).not.toBeNull();
  });

  it('Exportar descarga vía a[download] y deja el aviso', async () => {
    const createObjectURL = vi.fn(() => 'blob:backup');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    const fixture = create();
    fixture.nativeElement.querySelector('#export-backup').click();

    await vi.waitFor(() => expect(vault.exportBackup).toHaveBeenCalled());
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup');

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Backup descargado en claro');
    });
  });

  it('Importar valida la forma, informa «n de m» y resume lo creado', async () => {
    const fixture = create();
    const json = serializeBackup(buildBackup([{ name: 'Importado', folders: [], secrets: [] }]));
    changeFile(fixture, { size: json.length, text: () => Promise.resolve(json) });

    await vi.waitFor(() => expect(vault.importBackup).toHaveBeenCalled());
    const [backup, onProgress] = vault.importBackup.mock.calls[0];
    expect(backup.vaults[0].name).toBe('Importado');

    onProgress(2, 5);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('2 de 5');

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Importados 1 vault nuevo');
    });
  });

  it('rechaza un archivo de más de 10 MB sin siquiera leerlo', async () => {
    const fixture = create();
    const text = vi.fn();
    changeFile(fixture, { size: MAX_BACKUP_BYTES + 1, text });

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('10 MB');
    });
    expect(vault.importBackup).not.toHaveBeenCalled();
    expect(text).not.toHaveBeenCalled();
  });

  it('un JSON con otra forma se rechaza con el error claro del validador', async () => {
    const fixture = create();
    changeFile(fixture, { size: 12, text: () => Promise.resolve('{"format":"otro-gestor"}') });

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('«format»');
    });
    expect(vault.importBackup).not.toHaveBeenCalled();
  });

  function create(): ComponentFixture<Dashboard> {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    return fixture;
  }

  function changeFile(fixture: ComponentFixture<Dashboard>, file: Partial<File>): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#import-backup');
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
});
