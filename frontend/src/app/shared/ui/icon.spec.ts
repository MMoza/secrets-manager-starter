import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Icon } from './icon';

/**
 * §7: el icono pinta la geometría de Lucide con viewBox 24×24, es
 * decorativo para screen readers (el nombre lo pone el control que lo
 * contiene) y respeta la escala de tamaños 16/18/20/24.
 */
describe('Icon', () => {
  function create(): ComponentFixture<Icon> {
    const fixture = TestBed.createComponent(Icon);
    fixture.componentRef.setInput('name', 'lock');
    fixture.detectChanges();
    return fixture;
  }

  function svg(fixture: ComponentFixture<Icon>): SVGElement {
    return fixture.nativeElement.querySelector('svg');
  }

  it('pinta el svg del icono pedido, oculto para lectores de pantalla', () => {
    const fixture = create();

    const element = svg(fixture);
    expect(element.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.getAttribute('stroke')).toBe('currentColor');
    expect(element.querySelectorAll('rect, path').length).toBeGreaterThan(0);
  });

  it('usa 16px por defecto y acepta los tamaños del catálogo', () => {
    const fixture = create();
    expect(svg(fixture).getAttribute('width')).toBe('16');

    fixture.componentRef.setInput('size', 20);
    fixture.detectChanges();
    expect(svg(fixture).getAttribute('width')).toBe('20');
  });
});
