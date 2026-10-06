/**
 * Generador de contraseñas — Phase 7 (ADR-015). crypto.getRandomValues
 * con selección sin sesgo de módulo (rechazo de bytes ≥ 256 − (256 mod n))
 * y garantía de al menos un carácter de cada clase activa, mezclada al
 * final para que la posición no delate la clase. 100% cliente: la
 * generación no sale del navegador.
 */

/** Opciones del generador; los defaults son los del ADR-015. */
export interface PasswordGeneratorOptions {
  /** Entre 4 y 128, por defecto 20. */
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** Quita 0/O/o/I/l/1| — desactivado por defecto. */
  excludeAmbiguous: boolean;
}

export const DEFAULT_GENERATOR_OPTIONS: PasswordGeneratorOptions = Object.freeze({
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  excludeAmbiguous: false,
});

export const MIN_PASSWORD_LENGTH = 4;
export const MAX_PASSWORD_LENGTH = 128;

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}<>?/.,:;';
/** Caracteres que se confunden al leer (0/O, l/1…): opción del ADR-015. */
const AMBIGUOUS = '0OoIl1|';

/**
 * Genera una contraseña con las opciones dadas. Lanza RangeError si la
 * longitud está fuera de rango o no queda ninguna clase activa — la UI
 * deshabilita el botón en ambos casos.
 */
export function generatePassword(options: PasswordGeneratorOptions = DEFAULT_GENERATOR_OPTIONS): string {
  const { length, excludeAmbiguous } = options;

  if (length < MIN_PASSWORD_LENGTH || length > MAX_PASSWORD_LENGTH) {
    throw new RangeError(`Longitud fuera de rango (${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH}).`);
  }

  const classes = [
    options.lower ? LOWER : '',
    options.upper ? UPPER : '',
    options.digits ? DIGITS : '',
    options.symbols ? SYMBOLS : '',
  ]
    .map((pool) => (excludeAmbiguous ? withoutAmbiguous(pool) : pool))
    .filter((pool) => pool.length > 0);

  if (classes.length === 0) {
    throw new RangeError('Debe quedar al menos una clase activa.');
  }

  const pool = classes.join('');
  const chars = classes.map((classPool) => pick(classPool));
  while (chars.length < length) {
    chars.push(pick(pool));
  }
  shuffle(chars);

  return chars.join('');
}

/** Un carácter de cada clase activa garantiza la cobertura; el resto, el pool total. */
function pick(pool: string): string {
  return pool[randomBelow(pool.length)];
}

/**
 * Aleatorio uniforme de [0, n) por rechazo de bytes con sesgo de módulo.
 * n ≤ 256 siempre aquí: los pools tienen ≤ 87 caracteres y la longitud,
 * ≤ 128.
 */
function randomBelow(n: number): number {
  const limit = 256 - (256 % n);
  const bytes = new Uint8Array(1);
  let byte = 0;
  do {
    crypto.getRandomValues(bytes);
    byte = bytes[0];
  } while (byte >= limit);

  return byte % n;
}

/** Fisher-Yates: cada posición con probabilidad 1/n, sin sesgo. */
function shuffle(chars: string[]): void {
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
}

function withoutAmbiguous(pool: string): string {
  return [...pool].filter((char) => !AMBIGUOUS.includes(char)).join('');
}
