import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { routes } from '../../app.routes';
import { authGuard } from '../../core/guards/auth-guard';
import type { AuditLogItem, AuditLogPage } from '../../shared/models/audit.models';
import { Audit } from './audit';

/**
 * ADR-016.5 por DOM + HTTP: primera página con evento en español,
 * recurso e IP; paginación con los parámetros del contrato; vacío y
 * error. El backend real ya está cubierto en tests/Controller/AuditTest.
 */
describe('Audit', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Audit>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Audit);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('pinta eventos en español con fecha, recurso e IP y su paginación', async () => {
    const request = nextRequest();
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('20');
    request.flush(
      page(1, 42, [
        {
          id: 3,
          event: 'SecretCreated',
          context: { resourceType: 'secret', resourceId: '3f2504e0-4f89-11d3-9a0c-0305e82c3301' },
          ip: '127.0.0.1',
          createdAt: '2026-10-06T10:00:00+00:00',
        },
        {
          id: 2,
          event: 'LoginFailed',
          context: null,
          ip: null,
          createdAt: '2026-10-06T09:00:00+00:00',
        },
        {
          id: 1,
          event: 'LoginSucceeded',
          context: null,
          ip: '::1',
          createdAt: '2026-10-06T08:00:00+00:00',
        },
      ]),
    );
    await settle();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Secreto creado');
    expect(text).toContain('Inicio de sesión fallido');
    expect(text).toContain('Inicio de sesión correcto');
    expect(text).toContain('secret 3f2504e0…');
    expect(text).toContain('127.0.0.1');
    expect(text).toContain('Página 1 de 3');
    expect(text).toContain('42 eventos');
    // Fecha dd/MM/yyyy HH:mm:ss sin atarse a la zona horaria del run
    expect(text).toMatch(/\d{2}\/\d{2}\/2026 \d{2}:\d{2}:\d{2}/);
    // IP y recurso nulos → «—» en sus celdas: 3 filas × 4 columnas
    expect(fixture.nativeElement.querySelectorAll('td')).toHaveLength(12);

    expect((fixture.nativeElement.querySelector('#audit-prev') as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((fixture.nativeElement.querySelector('#audit-next') as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it('pagina hacia delante y hacia atrás enviando page del contrato', async () => {
    nextRequest().flush(page(1, 45, [item(1)]));
    await settle();

    click('#audit-next');
    const second = nextRequest();
    expect(second.request.params.get('page')).toBe('2');
    second.flush(page(2, 45, [item(2)]));
    await settle();
    expect(fixture.nativeElement.textContent).toContain('Página 2 de 3');

    click('#audit-prev');
    const back = nextRequest();
    expect(back.request.params.get('page')).toBe('1');
    back.flush(page(1, 45, [item(1)]));
    await settle();
    expect(fixture.nativeElement.textContent).toContain('Página 1 de 3');
  });

  it('en la última página el botón Siguiente queda deshabilitado', async () => {
    nextRequest().flush(page(1, 45, [item(1)]));
    await settle();

    click('#audit-next');
    nextRequest().flush(page(2, 45, [item(2)]));
    await settle();
    click('#audit-next');
    nextRequest().flush(page(3, 45, [item(3)]));
    await settle();

    const next = fixture.nativeElement.querySelector('#audit-next') as HTMLButtonElement;
    expect(next.disabled).toBe(true);
  });

  it('sin eventos muestra el placeholder en vez de la tabla', async () => {
    nextRequest().flush(page(1, 0, []));
    await settle();

    expect(fixture.nativeElement.textContent).toContain('Todavía no hay eventos');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
  });

  it('un error del servidor se traduce a un mensaje para la persona', async () => {
    nextRequest().flush({}, { status: 500, statusText: 'Server Error' });
    await settle();

    expect(fixture.nativeElement.textContent).toContain('No se pudo cargar la auditoría.');
  });

  it('la ruta /app/tools/audit está declarada con authGuard y carga perezosa', () => {
    nextRequest().flush(page(1, 0, []));

    const route = routes.find((item) => item.path === 'app/tools/audit');

    expect(route?.canActivate).toEqual([authGuard]);
    expect(typeof route?.loadComponent).toBe('function');
  });

  function nextRequest(): TestRequest {
    return http.expectOne((req) => req.url === '/api/audit');
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function click(selector: string): void {
    fixture.nativeElement.querySelector(selector).click();
    fixture.detectChanges();
  }

  function item(id: number): AuditLogItem {
    return {
      id,
      event: 'SecretCreated',
      context: { resourceType: 'secret', resourceId: `${id}f2504e0-4f89-11d3-9a0c-0305e82c3301` },
      ip: '10.0.0.1',
      createdAt: '2026-10-06T10:00:00+00:00',
    };
  }

  function page(current: number, total: number, items: AuditLogItem[]): AuditLogPage {
    return { items, page: current, pageSize: 20, total };
  }
});
