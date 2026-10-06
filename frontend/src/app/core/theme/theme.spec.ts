import { TestBed } from '@angular/core/testing';
import { Theme } from './theme';

/**
 * §21/§22: oscuro por defecto, preferencia persistida y cambio en vivo
 * vía `data-theme` en <html> (que es lo que leen los tokens).
 */
describe('Theme', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('mln-theme');
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('mln-theme');
  });

  it('arranca en oscuro cuando no hay preferencia previa', () => {
    expect(TestBed.inject(Theme).theme()).toBe('dark');
  });

  it('respeta el tema que fijó index.html antes del primer pintado', () => {
    document.documentElement.setAttribute('data-theme', 'light');

    expect(TestBed.inject(Theme).theme()).toBe('light');
  });

  it('al alternar cambia la señal, el atributo y lo persiste', () => {
    const theme = TestBed.inject(Theme);

    theme.toggle();

    expect(theme.theme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('mln-theme')).toBe('light');

    theme.toggle();

    expect(theme.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('mln-theme')).toBe('dark');
  });
});
