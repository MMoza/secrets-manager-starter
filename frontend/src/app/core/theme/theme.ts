import { Injectable, signal } from '@angular/core';

export type ThemeName = 'dark' | 'light';

const STORAGE_KEY = 'mln-theme';

/**
 * Tema de la aplicación (§21/§22): oscuro por defecto (tema de marca) y
 * preferencia persistida. Quien decide el tema inicial es el script de
 * `index.html` antes del primer pintado; aquí solo leemos lo que haya en
 * `<html data-theme>` y a partir de ahí mandamos nosotros.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly _theme = signal<ThemeName>(readInitialTheme());

  /** Tema activo. */
  readonly theme = this._theme.asReadonly();

  /** Alterna oscuro ↔ claro y persiste la elección. */
  toggle(): void {
    this.set(this._theme() === 'dark' ? 'light' : 'dark');
  }

  set(theme: ThemeName): void {
    this._theme.set(theme);
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* Sin storage disponible el tema dura lo que dure la pestaña. */
    }
  }
}

function readInitialTheme(): ThemeName {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}
