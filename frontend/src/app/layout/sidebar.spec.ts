import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../core/auth/auth';
import { Sidebar } from './sidebar';

/**
 * Navegación lateral (UX §3, ADR-017): grupos Resumen · Vaults ·
 * Herramientas · Cuenta sobre el mapa `/app`, y nada de navegación
 * con la sesión cerrada. El enlace a Auditoría sigue vivo sin
 * unlock — la auditoría es metadata del servidor (ADR-016.5).
 */
describe('Sidebar', () => {
  let authStatus: ReturnType<typeof signal<'authenticated' | 'anonymous'>>;

  beforeEach(() => {
    authStatus = signal<'authenticated' | 'anonymous'>('authenticated');

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: Auth,
          useValue: { status: authStatus, email: signal('demo@example.com') },
        },
      ],
    });
  });

  function create(): ComponentFixture<Sidebar> {
    const fixture = TestBed.createComponent(Sidebar);
    fixture.detectChanges();
    return fixture;
  }

  function hrefs(fixture: ComponentFixture<Sidebar>): (string | null)[] {
    return [...fixture.nativeElement.querySelectorAll('a')].map((link: HTMLAnchorElement) =>
      link.getAttribute('href'),
    );
  }

  it('enlaza todo el mapa de destinos de /app', () => {
    const fixture = create();

    expect(hrefs(fixture)).toEqual(
      expect.arrayContaining([
        '/app',
        '/app/vaults',
        '/app/tools/password-generator',
        '/app/tools/audit',
        '/app/tools/backups',
        '/app/security',
        '/app/settings',
      ]),
    );
  });

  it('muestra las secciones agrupadas de Herramientas y Cuenta', () => {
    const fixture = create();

    const labels = [...fixture.nativeElement.querySelectorAll('.nav-label')].map(
      (node: HTMLElement) => node.textContent?.trim(),
    );
    expect(labels).toEqual(['Herramientas', 'Cuenta']);
    expect(
      fixture.nativeElement.querySelector('a[href="/app/tools/audit"]')?.textContent,
    ).toContain('Auditoría');
  });

  it('sin sesión no hay navegación lateral', () => {
    authStatus.set('anonymous');

    const fixture = create();

    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });
});
