import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { FolderView, SecretView } from '../../../shared/models/vault.models';
import { VaultState } from '../../../core/vault/vault-state';
import { SecretEditor } from './secret-editor';

const VAULT_ID = '11111111-2222-4333-8444-555555555555';
const SECRET_ID = '99999999-8888-4777-8666-555555555555';

/**
 * ADR-013, punto 1: formulario fijo por tipo y payload con sus 3
 * formas. Se conduce el formulario como lo haría quien lo usa (escribir,
 * cambiar el tipo, enviar) y se comprueba el draft que llega a VaultState.
 * El generador de contraseñas (ADR-015) se prueba igual, por DOM.
 */
describe('SecretEditor', () => {
  let vault: {
    folders: ReturnType<typeof signal<FolderView[]>>;
    createSecret: ReturnType<typeof vi.fn>;
    updateSecret: ReturnType<typeof vi.fn>;
    deleteSecret: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vault = {
      folders: signal<FolderView[]>([
        { id: '33333333-4444-4555-8666-777777777777', vaultId: VAULT_ID, name: 'Trabajo' },
      ]),
      createSecret: vi.fn().mockResolvedValue('nuevo-id'),
      updateSecret: vi.fn().mockResolvedValue(undefined),
      deleteSecret: vi.fn().mockResolvedValue(undefined),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: VaultState, useValue: vault }],
    });
  });

  it('tipo password: arma {username, password, notes} y exige su contraseña', async () => {
    const fixture = create();
    setInput(fixture, '#secret-title', 'GitHub');
    submit(fixture);

    // Sin password en su tipo no se envía nada
    await flush();
    expect(vault.createSecret).not.toHaveBeenCalled();
    expect(errorText(fixture)).toContain('La contraseña es obligatoria');

    setInput(fixture, '#secret-username', 'ana');
    setInput(fixture, '#secret-password', 's3cret');
    setInput(fixture, '#secret-notes', '2FA activado');
    submit(fixture);

    await vi.waitFor(() => expect(vault.createSecret).toHaveBeenCalled());
    expect(vault.createSecret).toHaveBeenCalledWith(VAULT_ID, {
      title: 'GitHub',
      type: 'password',
      favorite: false,
      folderId: null,
      payload: { username: 'ana', password: 's3cret', notes: '2FA activado' },
    });
  });

  it('tipo api_key: arma {identifier, secret, notes} e ignora los campos de contraseña', async () => {
    const fixture = create();
    setInput(fixture, '#secret-title', 'Stripe');
    selectType(fixture, 'api_key');
    setInput(fixture, '#secret-identifier', 'ak_live_1');
    setInput(fixture, '#secret-value', 'valor-secreto');
    setInput(fixture, '#secret-notes', 'producción');
    submit(fixture);

    await vi.waitFor(() => expect(vault.createSecret).toHaveBeenCalled());
    expect(vault.createSecret).toHaveBeenCalledWith(VAULT_ID, {
      title: 'Stripe',
      type: 'api_key',
      favorite: false,
      folderId: null,
      payload: { identifier: 'ak_live_1', secret: 'valor-secreto', notes: 'producción' },
    });
  });

  it('tipo secure_note: el payload es solo {notes}', async () => {
    const fixture = create();
    setInput(fixture, '#secret-title', 'Código de puerta');
    selectType(fixture, 'secure_note');
    setInput(fixture, '#secret-notes', '1234# del portal');
    submit(fixture);

    await vi.waitFor(() => expect(vault.createSecret).toHaveBeenCalled());
    expect(vault.createSecret).toHaveBeenCalledWith(VAULT_ID, {
      title: 'Código de puerta',
      type: 'secure_note',
      favorite: false,
      folderId: null,
      payload: { notes: '1234# del portal' },
    });
  });

  it('al editar rellena el formulario y llama a updateSecret con su id', async () => {
    const secret: SecretView = {
      id: SECRET_ID,
      vaultId: VAULT_ID,
      folderId: '33333333-4444-4555-8666-777777777777',
      type: 'password',
      favorite: true,
      title: 'GitHub',
      payload: { username: 'ana', password: 'p@ss', notes: 'n' },
      createdAt: '2026-10-06T10:00:00+00:00',
      updatedAt: '2026-10-06T10:00:00+00:00',
    };
    const fixture = create(secret);

    expect(fixture.nativeElement.querySelector('#secret-title').value).toBe('GitHub');
    expect(fixture.nativeElement.querySelector('#secret-username').value).toBe('ana');

    submit(fixture);

    await vi.waitFor(() => expect(vault.updateSecret).toHaveBeenCalled());
    expect(vault.updateSecret).toHaveBeenCalledWith(SECRET_ID, {
      title: 'GitHub',
      type: 'password',
      favorite: true,
      folderId: '33333333-4444-4555-8666-777777777777',
      payload: { username: 'ana', password: 'p@ss', notes: 'n' },
    });
    expect(vault.createSecret).not.toHaveBeenCalled();
  });

  it('el generador rellena el campo con la longitud y las clases elegidas', async () => {
    const fixture = create();
    setInput(fixture, '#gen-length', '12');
    toggleCheck(fixture, '#gen-upper');
    toggleCheck(fixture, '#gen-symbols');
    click(fixture, '#generate-password');

    const value: string = fixture.nativeElement.querySelector('#secret-password').value;
    expect(value).toHaveLength(12);
    expect(value).toMatch(/^[a-z0-9]+$/);

    // La contraseña generada viaja en el payload al guardar
    setInput(fixture, '#secret-title', 'Generada');
    submit(fixture);

    await vi.waitFor(() => expect(vault.createSecret).toHaveBeenCalled());
    expect(vault.createSecret.mock.calls[0][1].payload.password).toBe(value);
  });

  it('sin clases activas el botón Generar queda deshabilitado', () => {
    const fixture = create();
    for (const id of ['#gen-lower', '#gen-upper', '#gen-digits', '#gen-symbols']) {
      toggleCheck(fixture, id);
    }

    expect(fixture.nativeElement.querySelector('#generate-password').disabled).toBe(true);
  });

  it('Copiar lleva el campo al portapapeles y lo anuncia en la interfaz', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    const fixture = create();
    setInput(fixture, '#secret-password', 'valor-copiado');
    click(fixture, '#copy-password');
    await flush();
    fixture.detectChanges();

    expect(writeText).toHaveBeenCalledWith('valor-copiado');
    expect(fixture.nativeElement.textContent).toContain('Copiado al portapapeles');
  });

  it('activa TOTP con un secreto base32, muestra el código y lo guarda en el payload', async () => {
    const fixture = create();
    setInput(fixture, '#secret-title', 'Banco');
    setInput(fixture, '#secret-password', 'contraseña123');
    setInput(fixture, '#totp-setup', ' jbsw y3dp ehpk 3pxp ');
    click(fixture, '#totp-configure');

    const code = await currentCode(fixture);
    expect(code).toMatch(/^\d{6}$/);
    expect(fixture.nativeElement.querySelector('.totp-countdown').textContent).toMatch(
      /Siguiente código en \d+ s/,
    );

    submit(fixture);
    await vi.waitFor(() => expect(vault.createSecret).toHaveBeenCalled());
    // Forma canónica: mayúsculas, sin espacios ni padding (ADR-015)
    expect(vault.createSecret.mock.calls[0][1].payload.totp).toBe('JBSWY3DPEHPK3PXP');
  });

  it('una URI otpauth con parámetros no por defecto se guarda como URI normalizada', async () => {
    const fixture = create();
    setInput(fixture, '#secret-title', 'Servicio con 2FA');
    setInput(fixture, '#secret-password', 'contraseña123');
    setInput(
      fixture,
      '#totp-setup',
      'otpauth://totp/ACME:ana@ejemplo.com?secret=jbswy3dpehpk3pxp&issuer=ACME&digits=8&period=60&algorithm=SHA256',
    );
    click(fixture, '#totp-configure');
    submit(fixture);

    await vi.waitFor(() => expect(vault.createSecret).toHaveBeenCalled());
    // issuer/label se descartan: el título del secreto ya etiqueta
    expect(vault.createSecret.mock.calls[0][1].payload.totp).toBe(
      'otpauth://totp/?secret=JBSWY3DPEHPK3PXP&digits=8&period=60&algorithm=SHA256',
    );
  });

  it('Verificar feedbacka en la UI el código actual sin persistir nada', async () => {
    const fixture = create();
    setInput(fixture, '#secret-title', 'Verificación');
    setInput(fixture, '#secret-password', 'contraseña123');
    setInput(fixture, '#totp-setup', 'JBSWY3DPEHPK3PXP');
    click(fixture, '#totp-configure');

    const code = await currentCode(fixture);

    setInput(fixture, '#totp-verify', code);
    click(fixture, '#totp-verify-button');
    await waitForText(fixture, 'El código es correcto.');

    const wrong = code === '000000' ? '111111' : '000000';
    setInput(fixture, '#totp-verify', wrong);
    click(fixture, '#totp-verify-button');
    await waitForText(fixture, 'Código incorrecto o caducado.');

    // El veredicto no forma parte del payload: solo se guarda el secreto
    submit(fixture);
    await vi.waitFor(() => expect(vault.createSecret).toHaveBeenCalled());
    expect(vault.createSecret.mock.calls[0][1].payload.totp).toBe('JBSWY3DPEHPK3PXP');
    expect(vault.createSecret.mock.calls[0][1].payload.verdict).toBeUndefined();
  });

  it('un secreto inválido muestra el error y no activa TOTP', () => {
    const fixture = create();
    setInput(fixture, '#totp-setup', '¡esto no es base32!');
    click(fixture, '#totp-configure');

    expect(errorText(fixture)).toContain('base32 inválido');
    expect(fixture.nativeElement.querySelector('.totp-code')).toBeNull();
  });

  it('al editar el TOTP se muestra y «Quitar» lo elimina del payload', async () => {
    const secret: SecretView = {
      id: SECRET_ID,
      vaultId: VAULT_ID,
      folderId: null,
      type: 'password',
      favorite: false,
      title: 'Banco',
      payload: { username: 'ana', password: 'p@ss', notes: '', totp: 'JBSWY3DPEHPK3PXP' },
      createdAt: '2026-10-06T10:00:00+00:00',
      updatedAt: '2026-10-06T10:00:00+00:00',
    };
    const fixture = create(secret);

    expect(await currentCode(fixture)).toMatch(/^\d{6}$/);

    submit(fixture);
    await vi.waitFor(() => expect(vault.updateSecret).toHaveBeenCalled());
    expect(vault.updateSecret.mock.calls[0][1].payload.totp).toBe('JBSWY3DPEHPK3PXP');

    click(fixture, '#totp-remove');
    expect(fixture.nativeElement.querySelector('.totp-code')).toBeNull();

    submit(fixture);
    await vi.waitFor(() => expect(vault.updateSecret).toHaveBeenCalledTimes(2));
    expect(vault.updateSecret.mock.calls[1][1].payload.totp).toBeUndefined();
  });

  function create(secret: SecretView | null = null): ComponentFixture<SecretEditor> {
    const fixture = TestBed.createComponent(SecretEditor);
    fixture.componentRef.setInput('vaultId', VAULT_ID);
    fixture.componentRef.setInput('secret', secret);
    fixture.detectChanges();
    return fixture;
  }

  function setInput(
    fixture: ComponentFixture<SecretEditor>,
    selector: string,
    value: string,
  ): void {
    const element: HTMLInputElement | HTMLTextAreaElement =
      fixture.nativeElement.querySelector(selector);
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }

  function selectType(fixture: ComponentFixture<SecretEditor>, value: string): void {
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#secret-type');
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
  }

  function toggleCheck(fixture: ComponentFixture<SecretEditor>, selector: string): void {
    const element: HTMLInputElement = fixture.nativeElement.querySelector(selector);
    element.click();
    fixture.detectChanges();
  }

  function click(fixture: ComponentFixture<SecretEditor>, selector: string): void {
    fixture.nativeElement
      .querySelector(selector)
      .dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();
  }

  function submit(fixture: ComponentFixture<SecretEditor>): void {
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  function errorText(fixture: ComponentFixture<SecretEditor>): string {
    return [...fixture.nativeElement.querySelectorAll('.field-error')]
      .map((node) => node.textContent)
      .join(' ');
  }

  /** Espera a que el HMAC (Web Crypto) llegue y devuelve el código mostrado. */
  function currentCode(fixture: ComponentFixture<SecretEditor>): Promise<string> {
    return vi.waitFor(() => {
      fixture.detectChanges();
      const code: string = fixture.nativeElement.querySelector('.totp-code').textContent.trim();
      expect(code).toMatch(/^\d{6}$/);
      return code;
    });
  }

  /** Repinta hasta que el DOM contenga el texto (las acciones son async). */
  function waitForText(fixture: ComponentFixture<SecretEditor>, text: string): Promise<void> {
    return vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(text);
    });
  }

  /** Deja pasar los microtareas de los mocks resueltos. */
  function flush(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }
});
