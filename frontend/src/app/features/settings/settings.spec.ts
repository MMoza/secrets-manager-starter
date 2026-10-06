import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { Theme } from '../../core/theme/theme';
import { Settings } from './settings';

/**
 * /app/settings (UX §17) con lo único que existe hoy: apariencia
 * (tema oscuro/claro persistido) y la cuenta activa. Sin grupos
 * ficticios (UX §29.6).
 */
describe('Settings', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('mln-theme');

    TestBed.configureTestingModule({
      imports: [Settings],
      providers: [
        provideRouter([]),
        {
          provide: Auth,
          useValue: { status: signal('authenticated'), email: signal('demo@example.com') },
        },
      ],
    });
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('mln-theme');
    TestBed.resetTestingModule();
  });

  it('permite cambiar el tema a claro y lo persiste', () => {
    const fixture = create();

    const light: HTMLButtonElement = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button) => button.textContent?.includes('Claro'),
    ) as HTMLButtonElement;
    light.click();
    fixture.detectChanges();

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('mln-theme')).toBe('light');
    expect(TestBed.inject(Theme).theme()).toBe('light');
    expect(light.getAttribute('aria-pressed')).toBe('true');
  });

  it('muestra la cuenta activa sin prometer operaciones que no existen', () => {
    const fixture = create();

    const text: string = fixture.nativeElement.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('demo@example.com');
    expect(text).toContain('Apariencia');
    expect(text).not.toContain('Idioma');
    expect(text).not.toContain('Notificaciones');
  });

  function create(): ComponentFixture<Settings> {
    const fixture = TestBed.createComponent(Settings);
    fixture.detectChanges();
    return fixture;
  }
});
