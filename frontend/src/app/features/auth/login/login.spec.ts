import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Auth } from '../../../core/auth/auth';
import { VaultState } from '../../../core/vault/vault-state';
import { Login } from './login';

/**
 * Flujo de login tal y como lo ve quien lo usa: rellenar el formulario
 * y enviarlo. Aquí se cubre el auto-unlock post-login (ADR-013, punto
 * 4): la Master Password está en mano, así que la Vault Key se
 * desenvuelve en ese acto — y si eso falla, la sesión no se pierde.
 */
describe('Login', () => {
  let auth: { login: ReturnType<typeof vi.fn> };
  let vault: { unlock: ReturnType<typeof vi.fn>; status: ReturnType<typeof signal<string>> };
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    auth = { login: vi.fn().mockResolvedValue(undefined) };
    vault = { unlock: vi.fn().mockResolvedValue(undefined), status: signal('locked') };

    TestBed.configureTestingModule({
      // Router real: la plantilla lleva routerLink (back link y enlaces)
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: auth },
        { provide: VaultState, useValue: vault },
      ],
    });

    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true as never);
  });

  it('tras el login desenvuelve la Vault Key y navega al resumen', async () => {
    createAndSubmit('demo@example.com', 'master-password');

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/app']));
    expect(auth.login).toHaveBeenCalledWith('demo@example.com', 'master-password');
    expect(vault.unlock).toHaveBeenCalledWith('master-password');
    // El unlock ocurre antes de entrar en /app
    expect(vault.unlock.mock.invocationCallOrder[0]).toBeLessThan(
      navigate.mock.invocationCallOrder[0],
    );
  });

  it('si el unlock falla, la sesión creada sigue y se navega igualmente', async () => {
    vault.unlock.mockRejectedValue(new Error('material dañado'));

    const fixture = createAndSubmit('demo@example.com', 'master-password');

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/app']));
    expect(auth.login).toHaveBeenCalled();
    fixture.detectChanges();
    // Sin sesión habría error visible; con ella, /app muestra el prompt
    expect(fixture.nativeElement.querySelector('.form-error')).toBeNull();
  });

  it('un login fallido no intenta el unlock ni navega', async () => {
    auth.login.mockRejectedValue(new HttpErrorResponse({ status: 401 }));

    const fixture = createAndSubmit('demo@example.com', 'mal');

    await vi.waitFor(() => {
      const message = fixture.nativeElement.querySelector('.form-error');
      expect(message?.textContent).toContain('incorrectos');
    });
    expect(vault.unlock).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ofrece volver a la landing, registrarse y la garantía en un tooltip', () => {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const root = fixture.nativeElement;

    expect(root.querySelector('a[href="/"]')).not.toBeNull();
    expect(root.querySelector('a[href="/register"]')).not.toBeNull();
    // El mensaje zero-knowledge vive en el tooltip de info (ADR-018.5)
    expect(root.querySelector('[role="tooltip"]')?.textContent).toContain(
      'verificador derivado con Argon2id',
    );
  });

  /** Rellena el formulario real del componente y dispara su submit. */
  function createAndSubmit(email: string, password: string): ComponentFixture<Login> {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();

    setInput(fixture.nativeElement.querySelector('#email'), email);
    setInput(fixture.nativeElement.querySelector('#password'), password);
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
