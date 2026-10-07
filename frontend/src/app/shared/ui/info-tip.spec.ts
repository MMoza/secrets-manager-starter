import { Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { InfoTip } from './info-tip';

/**
 * Tooltip de info (ADR-018.5) como lo ve quien lo usa: cerrado por
 * defecto, el clic lo abre y lo vuelve a a cerrar, y el botón expone
 * el estado con aria-expanded.
 */
describe('InfoTip', () => {
  @Component({
    template: `<app-info-tip label="Cómo protegemos tu contraseña">
      Tu Master Password no sale del navegador.
    </app-info-tip>`,
    imports: [InfoTip],
  })
  class Host {}

  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Host] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  it('empieza cerrado con el tooltip oculto pero en el DOM', () => {
    const { button, tip } = parts();

    expect(button.getAttribute('aria-label')).toBe('Cómo protegemos tu contraseña');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(tip.hasAttribute('hidden')).toBe(true);
    expect(tip.getAttribute('role')).toBe('tooltip');
    expect(tip.textContent).toContain('no sale del navegador');
  });

  it('el clic abre el tooltip y lo enlaza con aria-describedby', () => {
    const { button, tip } = parts();

    button.click();
    fixture.detectChanges();

    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(tip.hasAttribute('hidden')).toBe(false);
    expect(button.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('un segundo clic lo vuelve a cerrar', () => {
    const { button, tip } = parts();

    button.click();
    fixture.detectChanges();
    button.click();
    fixture.detectChanges();

    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(tip.hasAttribute('hidden')).toBe(true);
    expect(button.getAttribute('aria-describedby')).toBeNull();
  });

  function parts(): { button: HTMLElement; tip: HTMLElement } {
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector<HTMLElement>('button');
    const tip = root.querySelector<HTMLElement>('[role="tooltip"]');

    if (!button || !tip) {
      throw new Error('falta el botón o el tooltip');
    }

    return { button, tip };
  }
});
