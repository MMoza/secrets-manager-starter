import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { VaultState } from '../../core/vault/vault-state';
import type { AuditLogItem, AuditLogPage } from '../../shared/models/audit.models';
import { Overview } from './overview';

/**
 * /app (UX §4) tal y como lo ve quien entra recién: saludo, recuento
 * de vaults y secretos (metadata), actividad reciente de la auditoría
 * y acciones rápidas. Con el vault bloqueado solo ofrece el unlock.
 */
describe('Overview', () => {
  const STAMP = '2026-10-06T10:00:00+00:00';
  const VAULT_ID = '11111111-2222-4333-8444-555555555555';

  let http: HttpTestingController;
  let vault: {
    status: ReturnType<typeof signal<'locked' | 'unlocked'>>;
    vaults: ReturnType<
      typeof signal<{ id: string; name: string; createdAt: string; updatedAt: string }[]>
    >;
    stats: ReturnType<typeof signal<Record<string, { secrets: number; folders: number }>>>;
    loadStats: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vault = {
      status: signal<'locked' | 'unlocked'>('unlocked'),
      vaults: signal([{ id: VAULT_ID, name: 'Trabajo', createdAt: STAMP, updatedAt: STAMP }]),
      stats: signal({ [VAULT_ID]: { secrets: 3, folders: 2 } }),
      loadStats: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      imports: [Overview],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: VaultState, useValue: vault },
        {
          provide: Auth,
          useValue: { status: signal('authenticated'), email: signal('demo@example.com') },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('saluda, resume los recuentos y ofrece las acciones rápidas', async () => {
    const fixture = await createAndSettle();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toMatch(/Buenos días|Buenas tardes|Buenas noches/);
    expect(text).toContain('Tus secretos están seguros');
    expect(text).toContain('1 vault');
    expect(text).toContain('3 en total');
    expect(text).toContain('Nuevo secreto');
    expect(text).toContain('Generar contraseña');
    expect(text).toContain('Crear carpeta');
    expect(
      fixture.nativeElement.querySelector('a[href="/app/tools/password-generator"]'),
    ).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/app/vaults"]')).not.toBeNull();
    // Con un solo vault, las acciones rápidas apuntan directo a él
    expect(
      fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}/secrets/new"]`),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector(`a[href="/app/vaults/${VAULT_ID}/folders"]`),
    ).not.toBeNull();
    expect(vault.loadStats).toHaveBeenCalled();
  });

  it('pinta la actividad reciente con las etiquetas en español', async () => {
    const fixture = TestBed.createComponent(Overview);
    fixture.detectChanges();
    recent().flush(page([item(2, 'SecretCreated'), item(1, 'LoginSucceeded')]));
    await fixture.whenStable();
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Secreto creado');
    expect(text).toContain('Inicio de sesión correcto');
    expect(fixture.nativeElement.querySelector('a[href="/app/tools/audit"]')).not.toBeNull();
  });

  it('un fallo de la auditoría deja la sección con su error, sin romper la página', async () => {
    const fixture = TestBed.createComponent(Overview);
    fixture.detectChanges();
    recent().flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('No se pudo cargar la actividad reciente.');
    expect(fixture.nativeElement.querySelector('a[href="/app/vaults"]')).not.toBeNull();
  });

  it('con el vault bloqueado solo está el prompt de unlock', async () => {
    vault.status.set('locked');

    const fixture = await createAndSettle();

    expect(fixture.nativeElement.querySelector('#unlock-password')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Acciones rápidas');
    expect(fixture.nativeElement.textContent).not.toContain('3 en total');
  });

  async function createAndSettle(): Promise<ComponentFixture<Overview>> {
    const fixture = TestBed.createComponent(Overview);
    fixture.detectChanges();
    recent().flush(page([]));
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function recent(): TestRequest {
    return http.expectOne((req) => req.url === '/api/audit');
  }

  function item(id: number, event: AuditLogItem['event']): AuditLogItem {
    return { id, event, context: null, ip: '127.0.0.1', createdAt: STAMP };
  }

  function page(items: AuditLogItem[]): AuditLogPage {
    return { items, page: 1, pageSize: 5, total: items.length };
  }
});
