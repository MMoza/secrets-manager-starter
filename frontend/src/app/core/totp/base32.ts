/**
 * Decodificación base32 propia — RFC 4648 §6, «sin padding» como fija el
 * ADR-015: se acepta con o sin «=», en cualquier mayúscula/minúscula
 * (el alfabeto es case-insensitive por diseño) y se rechaza todo
 * carácter fuera del alfabeto (RFC 4648 §3.3). Los espacios internos se
 * eliminan porque los secretos suelen llegar partidos en líneas desde
 * las apps de 2FA.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Bytes que representa el texto base32. Lanza Error con carácter inválido. */
export function base32Decode(input: string): Uint8Array<ArrayBuffer> {
  const cleaned = input.replace(/\s+/g, '').replace(/=+$/, '').toUpperCase();

  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const char of cleaned) {
    const value = ALPHABET.indexOf(char);
    if (value === -1) {
      throw new Error(`Carácter base32 inválido: «${char}».`);
    }

    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bytes.push((buffer >>> (bits - 8)) & 0xff);
      bits -= 8;
      buffer &= (1 << bits) - 1;
    }
  }

  return new Uint8Array(bytes);
}

/**
 * Forma canónica para almacenar un secreto: sin espacios, sin padding y
 * en mayúsculas. Valida el alfabeto (y que no esté vacío) decodificando.
 */
export function normalizeBase32(input: string): string {
  const cleaned = input.replace(/\s+/g, '').replace(/=+$/, '').toUpperCase();

  if (cleaned === '') {
    throw new Error('El secreto base32 está vacío.');
  }
  base32Decode(cleaned);

  return cleaned;
}
