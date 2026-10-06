import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PasswordGenerator } from './password-generator';

/**
 * /app/tools/password-generator (UX §13): generación local con las
 * opciones del ADR-015 y copia al clipboard con su confirmación. La
 * mecánica criptográfica está cubierta en generate-password.spec.
 */
describe('PasswordGenerator', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PasswordGenerator],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('genera una contraseña de la longitud que pide el slider', () => {
    const fixture = create();
    setRange(fixture, '32');

    fixture.nativeElement.querySelector('#generator-generate').click();
    fixture.detectChanges();

    const output: HTMLInputElement = fixture.nativeElement.querySelector('#generator-output');
    expect(output.value).toHaveLength(32);
  });

  it('sin ninguna clase activa no deja generar y lo explica', () => {
    const fixture = create();
    for (const id of ['#gen-lower', '#gen-upper', '#gen-digits', '#gen-symbols']) {
      const box: HTMLInputElement = fixture.nativeElement.querySelector(id);
      box.click();
    }
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#generator-generate').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Activa al menos una clase');
  });

  it('Copiar lleva el valor al clipboard y lo confirma', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    const fixture = create();
    fixture.nativeElement.querySelector('#generator-generate').click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('#generator-copy').click();

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Copiado al portapapeles');
    });
    expect(writeText).toHaveBeenCalledWith(expect.any(String));
  });

  function create(): ComponentFixture<PasswordGenerator> {
    const fixture = TestBed.createComponent(PasswordGenerator);
    fixture.detectChanges();
    return fixture;
  }

  function setRange(fixture: ComponentFixture<PasswordGenerator>, value: string): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#generator-length');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }
});
