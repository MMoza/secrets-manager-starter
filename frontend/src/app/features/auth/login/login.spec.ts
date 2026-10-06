import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Router } from '@angular/router';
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
  let router: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = { login: vi.fn().mockResolvedValue(undefined) };
    vault = { unlock: vi.fn().mockResolvedValue(undefined), status: signal('locked') };
    router = { navigate: vi.fn().mockResolvedValue(true) };

    TestBed.configureTestingModule({
      providers: [
        { provide: Auth, useValue: auth },
        { provide: VaultState, useValue: vault },
        { provide: Router, useValue: router },
      ],
    });
  });

  it('tras el login desenvuelve la Vault Key y navega al dashboard', async () => {
    createAndSubmit('demo@example.com', 'master-password');

    await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledWith(['/dashboard']));
    expect(auth.login).toHaveBeenCalledWith('demo@example.com', 'master-password');
    expect(vault.unlock).toHaveBeenCalledWith('master-password');
    // El unlock ocurre antes de entrar al dashboard
    expect(vault.unlock.mock.invocationCallOrder[0]).toBeLessThan(
      router.navigate.mock.invocationCallOrder[0],
    );
  });

  it('si el unlock falla, la sesión creada sigue y se navega igualmente', async () => {
    vault.unlock.mockRejectedValue(new Error('material dañado'));

    const fixture = createAndSubmit('demo@example.com', 'master-password');

    await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledWith(['/dashboard']));
    expect(auth.login).toHaveBeenCalled();
    fixture.detectChanges();
    // Sin sesión habría error visible; con ella, el dashboard muestra el prompt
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
    expect(router.navigate).not.toHaveBeenCalled();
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
