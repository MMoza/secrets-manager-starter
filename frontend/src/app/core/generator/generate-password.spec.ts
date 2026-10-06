import {
  DEFAULT_GENERATOR_OPTIONS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  generatePassword,
} from './generate-password';

/**
 * Phase 7 — ADR-015: longitud exacta, cobertura de todas las clases
 * activas, exclusión de ambiguos y aleatoriedad real con
 * crypto.getRandomValues. Ninguna aserción depende de la suerte: las
 * garantías son por construcción.
 */
describe('generatePassword', () => {
  it('por defecto genera 20 caracteres con las cuatro clases', () => {
    const password = generatePassword();

    expect(password).toHaveLength(DEFAULT_GENERATOR_OPTIONS.length);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[0-9]/);
    expect(password).toMatch(/[!@#$%^&*()\-_=+[\]{}<>?/.,:;]/);
  });

  it('respeta la longitud pedida en los extremos del rango', () => {
    expect(generatePassword({ ...DEFAULT_GENERATOR_OPTIONS, length: MIN_PASSWORD_LENGTH })).toHaveLength(4);
    expect(generatePassword({ ...DEFAULT_GENERATOR_OPTIONS, length: MAX_PASSWORD_LENGTH })).toHaveLength(128);
  });

  it('rechaza longitudes fuera de rango y clases vacías', () => {
    expect(() => generatePassword({ ...DEFAULT_GENERATOR_OPTIONS, length: 3 })).toThrow(RangeError);
    expect(() => generatePassword({ ...DEFAULT_GENERATOR_OPTIONS, length: 129 })).toThrow(RangeError);
    expect(() =>
      generatePassword({ ...DEFAULT_GENERATOR_OPTIONS, lower: false, upper: false, digits: false, symbols: false }),
    ).toThrow(RangeError);
  });

  it('PIN de solo dígitos: únicamente la clase activa', () => {
    const pin = generatePassword({
      ...DEFAULT_GENERATOR_OPTIONS,
      length: 6,
      lower: false,
      upper: false,
      symbols: false,
    });

    expect(pin).toMatch(/^[0-9]+$/);
    expect(pin).toHaveLength(6);
  });

  it('excluir ambiguos no deja 0/O/o/I/l/1 ni la barra vertical', () => {
    for (let i = 0; i < 20; i++) {
      expect(generatePassword({ ...DEFAULT_GENERATOR_OPTIONS, excludeAmbiguous: true })).not.toMatch(/[0OoIl1|]/);
    }
  });

  it('la aleatoriedad es real: 20 generaciones seguidas no se repiten', () => {
    const samples = new Set(Array.from({ length: 20 }, () => generatePassword()));

    expect(samples.size).toBe(20);
  });
});
