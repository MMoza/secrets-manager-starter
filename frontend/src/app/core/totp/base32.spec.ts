import { base32Decode, normalizeBase32 } from './base32';

/**
 * KAT con los vectores de la §10 del RFC 4648 (descargado del RFC, no
 * de memoria) más las tolerancias de pegado y el rechazo de alfabeto
 * que exige la §3.3.
 */
describe('base32Decode', () => {
  const encoder = new TextEncoder();

  it('los 7 vectores BASE32 del RFC 4648 §10', () => {
    const vectors: [plain: string, encoded: string][] = [
      ['', ''],
      ['f', 'MY======'],
      ['fo', 'MZXQ===='],
      ['foo', 'MZXW6==='],
      ['foob', 'MZXW6YQ='],
      ['fooba', 'MZXW6YTB'],
      ['foobar', 'MZXW6YTBOI======'],
    ];

    for (const [plain, encoded] of vectors) {
      expect([...base32Decode(encoded)]).toEqual([...encoder.encode(plain)]);
    }
  });

  it('acepta minúsculas, espacios internos y sin padding', () => {
    expect([...base32Decode(' mzxw6 ytboi =====')]).toEqual([...encoder.encode('foobar')]);
    expect([...base32Decode('mzxw6ytboi')]).toEqual([...encoder.encode('foobar')]);
  });

  it('rechaza cualquier carácter fuera del alfabeto (RFC 4648 §3.3)', () => {
    expect(() => base32Decode('MZXW6!TB')).toThrow(/inválido/);
    expect(() => base32Decode('MZXW6YTB1')).toThrow(/inválido/);
    expect(() => base32Decode('MZXW6YTB0')).toThrow(/inválido/);
  });

  it('normalizeBase32 deja la forma canónica y valida', () => {
    expect(normalizeBase32(' jbsw y3dp ehpk 3pxp = ')).toBe('JBSWY3DPEHPK3PXP');
    expect(() => normalizeBase32('')).toThrow(/vacío/);
    expect(() => normalizeBase32('   ')).toThrow(/vacío/);
    expect(() => normalizeBase32('no-valid!')).toThrow();
  });
});
