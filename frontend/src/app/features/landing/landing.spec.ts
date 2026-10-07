import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Landing } from './landing';

/**
 * Landing (ADR-018.1) tal y como la ve quien llega sin sesión: los dos
 * accesos del hero navegan a las páginas públicas, la marca tipográfica
 * se mantiene mientras no cargue el wordmark y las garantías anunciadas
 * son las que la app realmente cumple.
 */
describe('Landing', () => {
  let fixture: ComponentFixture<Landing>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Landing);
    fixture.detectChanges();
  });

  it('ofrece login y registro desde el hero y el CTA final', () => {
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('a[href="/login"]')).not.toBeNull();
    expect(root.querySelectorAll('a[href="/register"]').length).toBeGreaterThanOrEqual(2);
  });

  it('mantiene la marca tipográfica hasta que el wordmark carga', () => {
    const root = fixture.nativeElement as HTMLElement;
    const img = root.querySelector<HTMLImageElement>('img[src="brand/logo-wordmark.png"]');
    const fallback = () => root.querySelector('p.text-3xl');

    expect(img).not.toBeNull();
    expect(img?.hasAttribute('hidden')).toBe(true);
    expect(fallback()).not.toBeNull();
    expect(fallback()?.textContent).toContain('mln-vaults');

    img?.dispatchEvent(new Event('load'));
    fixture.detectChanges();

    expect(img?.hasAttribute('hidden')).toBe(false);
    expect(fallback()).toBeNull();
  });

  it('resume las garantías reales del modelo', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('Zero-knowledge');
    expect(text).toContain('Argon2id');
    expect(text).toContain('15 minutos');
    expect(text).toContain('Sin recuperación posible');
  });
});
