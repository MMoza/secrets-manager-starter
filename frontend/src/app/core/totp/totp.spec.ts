import {
  DEFAULT_TOTP_ALGORITHM,
  DEFAULT_TOTP_DIGITS,
  DEFAULT_TOTP_PERIOD,
  generateTotp,
  parseTotpValue,
  serializeTotp,
  totpRemaining,
  verifyTotp,
  type TotpSettings,
} from './totp';

/**
 * KAT con los vectores del Appendix B del RFC 6238 (descargados del
 * RFC, no de memoria). El RFC publica códigos de 8 dígitos para tres
 * semillas ASCII; las semillas se pasan aquí en base32 (forma que
 * acepta la app) y se regeneran los 18 valores.
 */
describe('generateTotp — KAT RFC 6238', () => {
  // Semillas ASCII del RFC 6238 §Appendix B, pasadas a base32
  // (base64.b32encode de Python, implementación independiente)
  const SHA1_SEED = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  const SHA256_SEED = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA';
  const SHA512_SEED =
    'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA';

  const VECTORS: { time: number; sha1: string; sha256: string; sha512: string }[] = [
    { time: 59, sha1: '94287082', sha256: '46119246', sha512: '90693936' },
    { time: 1111111109, sha1: '07081804', sha256: '68084774', sha512: '25091201' },
    { time: 1111111111, sha1: '14050471', sha256: '67062674', sha512: '99943326' },
    { time: 1234567890, sha1: '89005924', sha256: '91819424', sha512: '93441116' },
    { time: 2000000000, sha1: '69279037', sha256: '90698825', sha512: '38618901' },
    { time: 20000000000, sha1: '65353130', sha256: '77737706', sha512: '47863826' },
  ];

  it('los 18 valores (6 tiempos × 3 algoritmos) coinciden con el RFC', async () => {
    for (const vector of VECTORS) {
      const at = vector.time * 1000;

      await expect(generateTotp({ secret: SHA1_SEED, digits: 8, period: 30, algorithm: 'SHA1' }, at)).resolves.toBe(
        vector.sha1,
      );
      await expect(
        generateTotp({ secret: SHA256_SEED, digits: 8, period: 30, algorithm: 'SHA256' }, at),
      ).resolves.toBe(vector.sha256);
      await expect(
        generateTotp({ secret: SHA512_SEED, digits: 8, period: 30, algorithm: 'SHA512' }, at),
      ).resolves.toBe(vector.sha512);
    }
  });

  it('el valor de 6 dígitos es el módulo 10^6 del vector de 8 (RFC 4226)', async () => {
    // 94287082 mod 10^6 = 287082, que es además el vector del
    // contador 1 de RFC 4226 Appendix D (59 s / 30 s = 1)
    const settings: TotpSettings = {
      secret: SHA1_SEED,
      digits: DEFAULT_TOTP_DIGITS,
      period: DEFAULT_TOTP_PERIOD,
      algorithm: DEFAULT_TOTP_ALGORITHM,
    };

    await expect(generateTotp(settings, 59 * 1000)).resolves.toBe('287082');
  });

  it('rellena con ceros a la izquierda hasta completar los dígitos', async () => {
    const settings: TotpSettings = {
      secret: SHA1_SEED,
      digits: 8,
      period: 30,
      algorithm: 'SHA1',
    };

    // Vector 07081804: empieza por cero y debe conservarlo
    await expect(generateTotp(settings, 1111111109 * 1000)).resolves.toBe('07081804');
  });
});

describe('parseTotpValue / serializeTotp — string mixto (ADR-015)', () => {
  it('un secreto base32 suelto usa los defaults RFC', () => {
    expect(parseTotpValue(' jbsw y3dp ehpk 3pxp ')).toEqual({
      secret: 'JBSWY3DPEHPK3PXP',
      digits: 6,
      period: 30,
      algorithm: 'SHA1',
    });
  });

  it('una URI otpauth extrae secret y respeta digits, period y algorithm', () => {
    const settings = parseTotpValue(
      'otpauth://totp/ACME:ana@ejemplo.com?secret=jbswy3dpehpk3pxp&issuer=ACME&digits=8&period=60&algorithm=SHA256',
    );

    expect(settings).toEqual({
      secret: 'JBSWY3DPEHPK3PXP',
      digits: 8,
      period: 60,
      algorithm: 'SHA256',
    });
  });

  it('acepta la URI en cualquier mayúscula/minúscula y HMAC- como prefijo', () => {
    expect(parseTotpValue('OTPAUTH://TOTP/Etiqueta?secret=JBSWY3DPEHPK3PXP&algorithm=hmac-sha512')).toEqual({
      secret: 'JBSWY3DPEHPK3PXP',
      digits: 6,
      period: 30,
      algorithm: 'SHA512',
    });
  });

  it('serializa en base32 suelto cuando todo es default', () => {
    expect(
      serializeTotp({ secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, algorithm: 'SHA1' }),
    ).toBe('JBSWY3DPEHPK3PXP');
  });

  it('serializa como URI otpauth cuando hay parámetros no por defecto', () => {
    expect(serializeTotp({ secret: 'JBSWY3DPEHPK3PXP', digits: 8, period: 60, algorithm: 'SHA256' })).toBe(
      'otpauth://totp/?secret=JBSWY3DPEHPK3PXP&digits=8&period=60&algorithm=SHA256',
    );
  });

  it('el par serialize → parse devuelve siempre los mismos ajustes', () => {
    const cases: TotpSettings[] = [
      { secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, algorithm: 'SHA1' },
      { secret: 'MZXW6YTBOI', digits: 7, period: 90, algorithm: 'SHA512' },
      { secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', digits: 8, period: 20, algorithm: 'SHA256' },
    ];

    for (const settings of cases) {
      expect(parseTotpValue(serializeTotp(settings))).toEqual(settings);
    }
  });

  it('rechaza vacíos, URIs hotp y campos fuera de rango', () => {
    expect(() => parseTotpValue('')).toThrow(/base32/);
    expect(() => parseTotpValue('otpauth://hotp/Label?secret=JBSWY3DPEHPK3PXP')).toThrow(/totp/);
    expect(() => parseTotpValue('otpauth://totp/Label')).toThrow(/secret/);
    expect(() => parseTotpValue('otpauth://totp/Label?secret=JBSWY3DPEHPK3PXP&digits=5')).toThrow(/6, 7 u 8/);
    expect(() => parseTotpValue('otpauth://totp/Label?secret=JBSWY3DPEHPK3PXP&period=0')).toThrow(/period/);
    expect(() => parseTotpValue('otpauth://totp/Label?secret=JBSWY3DPEHPK3PXP&algorithm=MD5')).toThrow(/algorithm/);
  });
});

describe('verifyTotp — ventana ±1 (desfase de reloj)', () => {
  const settings: TotpSettings = {
    secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
    digits: 8,
    period: 30,
    algorithm: 'SHA1',
  };

  it('acepta el código del periodo anterior, el actual y el siguiente', async () => {
    const now = 1234567890 * 1000;

    const previous = await generateTotp(settings, now - settings.period * 1000);
    const current = await generateTotp(settings, now);
    const next = await generateTotp(settings, now + settings.period * 1000);

    await expect(verifyTotp(previous, settings, now)).resolves.toBe(true);
    await expect(verifyTotp(current, settings, now)).resolves.toBe(true);
    await expect(verifyTotp(next, settings, now)).resolves.toBe(true);
  });

  it('rechaza el código de dos periodos atrás y los códigos falsos', async () => {
    const now = 1234567890 * 1000;

    const tooOld = await generateTotp(settings, now - 2 * settings.period * 1000);
    await expect(verifyTotp(tooOld, settings, now)).resolves.toBe(false);
    await expect(verifyTotp('00000000', settings, now)).resolves.toBe(false);
    await expect(verifyTotp('', settings, now)).resolves.toBe(false);
  });
});

describe('totpRemaining', () => {
  it('cuenta hacia atrás dentro del periodo actual (1..period)', () => {
    // 1000 s → 1000 % 30 = 10 → quedan 20 s
    expect(totpRemaining(30, 1000 * 1000)).toBe(20);
    // Borde exacto: al abrir el periodo quedan period segundos
    expect(totpRemaining(30, 990 * 1000)).toBe(30);
    // Último segundo del periodo
    expect(totpRemaining(30, 1019 * 1000)).toBe(1);
  });
});
