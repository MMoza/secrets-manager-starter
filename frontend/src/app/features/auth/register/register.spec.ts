import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Auth } from '../../../core/auth/auth';
import { VaultState } from '../../../core/vault/vault-state';
import { Register } from './register';

/**
 * Registro (ADR-018.3) tal y como lo ve quien crea la cuenta: la forma
 * se valida antes de enviar, el material lo genera Auth en cliente y la
 * entrada en la app es el mismo camino que el login — auto-unlock y
 * navegación al resumen.
 */
describe('Register', () => {
  let auth: { register: ReturnType<typeof vi.fn> };
  let vault: { unlock: ReturnType<typeof vi.fn>; status: ReturnType<typeof signal<string>> };
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    auth = { register: vi.fn().mockResolvedValue(undefined) };
    vault = { unlock: vi.fn().mockResolvedValue(undefined), status: signal('locked') };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: auth },
        { provide: VaultState, useValue: vault },
      ],
    });

    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true as never);
  });

  it('crea la cuenta, desenvuelve la bóveda y entra en /app', async () => {
    const fixture = createAndSubmit(
      'nuevo@example.com',
      'clave-super-segura-12',
      'clave-super-segura-12',
    );

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/app']));
    expect(auth.register).toHaveBeenCalledWith('nuevo@example.com', 'clave-super-segura-12');
    expect(vault.unlock).toHaveBeenCalledWith('clave-super-segura-12');
    // El unlock ocurre antes de entrar en /app
    expect(vault.unlock.mock.invocationCallOrder[0]).toBeLessThan(
      navigate.mock.invocationCallOrder[0],
    );
    expect(fixture.nativeElement.querySelector('.form-error')).toBeNull();
  });

  it('sin confirmación coincidente no envía nada', async () => {
    const fixture = createAndSubmit(
      'nuevo@example.com',
      'clave-super-segura-12',
      'otra-clave-distinta',
    );
    await vi.waitFor(() => expect(fixture.nativeElement.textContent).toContain('no coinciden'));

    expect(auth.register).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('aplica la política de 12 caracteres en cliente', async () => {
    const fixture = createAndSubmit('nuevo@example.com', 'corta', 'corta');
    await vi.waitFor(() =>
      expect(fixture.nativeElement.textContent).toContain('debe tener al menos 12 caracteres'),
    );

    expect(auth.register).not.toHaveBeenCalled();
  });

  it('rechaza un email inválido sin llegar a registrar', async () => {
    const fixture = createAndSubmit(
      'no-es-un-email',
      'clave-super-segura-12',
      'clave-super-segura-12',
    );
    await vi.waitFor(() => expect(fixture.nativeElement.textContent).toContain('email válido'));

    expect(auth.register).not.toHaveBeenCalled();
  });

  it('un email ya registrado se traduce a un mensaje claro', async () => {
    auth.register.mockRejectedValue(new HttpErrorResponse({ status: 409 }));

    const fixture = createAndSubmit(
      'ocupado@example.com',
      'clave-super-segura-12',
      'clave-super-segura-12',
    );

    await vi.waitFor(() => {
      const message = fixture.nativeElement.querySelector('.form-error');
      expect(message?.textContent).toContain('Ya existe una cuenta');
    });
    expect(vault.unlock).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ofrece volver a la landing y explica la cadena zero-knowledge', () => {
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    const root = fixture.nativeElement;

    expect(root.querySelector('a[href="/"]')).not.toBeNull();
    expect(root.querySelector('a[href="/login"]')).not.toBeNull();
    // El mensaje zero-knowledge vive dentro del tooltip de info (ADR-018.5)
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain(
      'verificador derivado con Argon2id',
    );
  });

  /** Rellena el formulario real del componente y dispara su submit. */
  function createAndSubmit(
    email: string,
    password: string,
    confirm: string,
  ): ComponentFixture<Register> {
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();

    setInput(fixture.nativeElement.querySelector('#email'), email);
    setInput(fixture.nativeElement.querySelector('#password'), password);
    setInput(fixture.nativeElement.querySelector('#password-confirm'), confirm);
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    return fixture;
  }

  function setInput(element: HTMLInputElement, value: string): void {
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }
});
