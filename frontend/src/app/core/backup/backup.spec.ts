import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  MAX_BACKUP_BYTES,
  backupFileName,
  buildBackup,
  parseBackup,
  serializeBackup,
  type BackupVault,
} from './backup';

/**
 * ADR-015.3: forma fija del archivo, validación con errores claros y
 * rechazo de cualquier JSON que no sea «nuestro» backup. Las claves
 * desconocidas del payload no pasan al import (la versión manda).
 */
describe('backup', () => {
  const vaults: BackupVault[] = [
    {
      name: 'Personal',
      folders: [{ id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', name: 'Bancos' }],
      secrets: [
        {
          type: 'password',
          title: 'Banco',
          favorite: true,
          folderId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
          payload: { username: 'ana', password: 's3cret', notes: '', totp: 'JBSWY3DPEHPK3PXP' },
        },
        {
          type: 'secure_note',
          title: 'Código',
          favorite: false,
          folderId: null,
          payload: { notes: '1234#' },
        },
      ],
    },
    { name: 'Vacío', folders: [], secrets: [] },
  ];

  it('buildBackup fija formato, versión y fecha de exportación', () => {
    const backup = buildBackup([]);

    expect(backup.format).toBe(BACKUP_FORMAT);
    expect(backup.v).toBe(BACKUP_VERSION);
    expect(backup.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(backup.vaults).toEqual([]);
  });

  it('serialize → parse es un roundtrip completo del contenido', () => {
    const parsed = parseBackup(serializeBackup(buildBackup(vaults)));

    expect(parsed.vaults).toEqual(vaults);
    expect(parsed.v).toBe(1);
  });

  it('rechaza JSON inválido, otra forma y otra versión con mensajes claros', () => {
    expect(() => parseBackup('{no es json')).toThrow(/JSON válido/);
    expect(() => parseBackup('"una cadena"')).toThrow(/forma de un backup/);
    expect(() => parseBackup(JSON.stringify({ format: 'otro-gestor', v: 1, vaults: [] }))).toThrow(/«format»/);
    expect(() => parseBackup(JSON.stringify({ format: BACKUP_FORMAT, v: 2, exportedAt: 'x', vaults: [] }))).toThrow(
      /v=1/,
    );
    expect(() => parseBackup(JSON.stringify({ format: BACKUP_FORMAT, v: 1, exportedAt: 'x' }))).toThrow(/vaults/);
  });

  it('las estructuras rotas se rechazan indicando la ruta exacta', () => {
    const broken = (path: string[], value: unknown): string => {
      const folder = { id: 'f1', name: 'carpeta' };
      const secret = { type: 'password', title: 't', favorite: false, folderId: null, payload: {} };
      const vault = { name: 'V', folders: [folder], secrets: [secret] };

      if (path[0] === 'name') {
        (vault as Record<string, unknown>)['name'] = value;
      } else if (path[0] === 'folders') {
        (folder as Record<string, unknown>)[path[1]] = value;
      } else {
        (secret as Record<string, unknown>)[path[1]] = value;
      }

      return JSON.stringify({ format: BACKUP_FORMAT, v: 1, exportedAt: 'x', vaults: [vault] });
    };

    expect(() => parseBackup(broken(['name'], 7))).toThrow(/vaults\[0\]\.name/);
    expect(() => parseBackup(broken(['folders', 'name'], 7))).toThrow(/vaults\[0\]\.folders\[0\]\.name/);
    expect(() => parseBackup(broken(['secrets', 'type'], 'magic'))).toThrow(/vaults\[0\]\.secrets\[0\]\.type/);
    expect(() => parseBackup(broken(['secrets', 'payload'], 'x'))).toThrow(/payload debe ser un objeto/);
    expect(() => parseBackup(broken(['secrets', 'folderId'], 9))).toThrow(/folderId/);
  });

  it('las claves de payload fuera de ADR-013/015 no pasan al import', () => {
    const text = JSON.stringify({
      format: BACKUP_FORMAT,
      v: 1,
      exportedAt: 'x',
      vaults: [
        {
          name: 'V',
          folders: [],
          secrets: [{ type: 'password', title: 't', favorite: false, folderId: null, payload: { password: 'p', extra: 'dato' } }],
        },
      ],
    });

    expect(parseBackup(text).vaults[0].secrets[0].payload).toEqual({ password: 'p' });
  });

  it('el límite son 10 MB y el nombre lleva la fecha ISO', () => {
    expect(MAX_BACKUP_BYTES).toBe(10 * 1024 * 1024);
    expect(backupFileName(new Date('2026-10-06T12:00:00Z'))).toBe('secrets-manager-backup-2026-10-06.json');
  });
});
