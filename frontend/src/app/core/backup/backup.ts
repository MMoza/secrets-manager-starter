/**
 * Backup JSON propio en claro — ADR-015.3. Solo export/import de
 * nuestros datos (la importación desde otros gestores queda fuera del
 * MVP, DOMAIN §7): el archivo lleva nombres, títulos y payloads sin
 * cifrar, así que la UI lo advierte y la descarga es manual.
 *
 * Módulo puro: construir, validar y parsear. La lectura del archivo y
 * la descarga viven en la UI; la creación de recursos, en VaultState.
 */
import type { SecretPayload, SecretType } from '../../shared/models/vault.models';
import { SECRET_TYPES } from '../../shared/vault-types';

export const BACKUP_FORMAT = 'secrets-manager-backup';
export const BACKUP_VERSION = 1;
/** Límite del archivo de backup (ADR-015.3): 10 MB. */
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

/** Carpeta sin vaultId: el vault es estructural en el archivo. */
export interface BackupFolder {
  /** Id original: solo sirve para remapear las carpetas al importar. */
  id: string;
  name: string;
}

export interface BackupSecret {
  type: SecretType;
  title: string;
  favorite: boolean;
  /** Id original de la carpeta de origen, o null si está en la raíz. */
  folderId: string | null;
  payload: SecretPayload;
}

export interface BackupVault {
  name: string;
  folders: BackupFolder[];
  secrets: BackupSecret[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  v: number;
  exportedAt: string;
  vaults: BackupVault[];
}

/** Forma canónica del archivo (forma + fecha de exportación). */
export function buildBackup(vaults: BackupVault[]): BackupFile {
  return {
    format: BACKUP_FORMAT,
    v: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    vaults,
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

export function backupFileName(now = new Date()): string {
  return `secrets-manager-backup-${now.toISOString().slice(0, 10)}.json`;
}

/**
 * Lee un archivo de backup validando forma y versión con errores
 * claros (ADR-015.3). Cualquier JSON con otra forma se rechaza.
 */
export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es JSON válido.');
  }

  if (!isRecord(data)) {
    throw new Error('El archivo no tiene la forma de un backup.');
  }
  if (data['format'] !== BACKUP_FORMAT) {
    throw new Error('No es un backup de Secrets Manager (campo «format» desconocido).');
  }
  if (data['v'] !== BACKUP_VERSION) {
    throw new Error(`Versión de backup no soportada: se espera v=${BACKUP_VERSION}.`);
  }
  if (typeof data['exportedAt'] !== 'string') {
    throw new Error('El backup no indica cuándo se exportó («exportedAt»).');
  }
  if (!Array.isArray(data['vaults'])) {
    throw new Error('El backup no contiene la lista «vaults».');
  }

  const vaults = data['vaults'].map((vault, index) => parseVault(vault, index));

  return { format: BACKUP_FORMAT, v: BACKUP_VERSION, exportedAt: data['exportedAt'], vaults };
}

function parseVault(value: unknown, index: number): BackupVault {
  const at = `vaults[${index}]`;
  if (!isRecord(value)) {
    throw new Error(`${at} no es un objeto.`);
  }
  if (typeof value['name'] !== 'string' || value['name'] === '') {
    throw new Error(`${at}.name debe ser el nombre del vault.`);
  }
  if (!Array.isArray(value['folders'])) {
    throw new Error(`${at}.folders debe ser una lista.`);
  }
  if (!Array.isArray(value['secrets'])) {
    throw new Error(`${at}.secrets debe ser una lista.`);
  }

  return {
    name: value['name'],
    folders: value['folders'].map((folder, folderIndex) => parseFolder(folder, index, folderIndex)),
    secrets: value['secrets'].map((secret, secretIndex) => parseSecret(secret, index, secretIndex)),
  };
}

function parseFolder(value: unknown, vaultIndex: number, index: number): BackupFolder {
  const at = `vaults[${vaultIndex}].folders[${index}]`;
  if (!isRecord(value)) {
    throw new Error(`${at} no es un objeto.`);
  }
  if (typeof value['id'] !== 'string' || value['id'] === '') {
    throw new Error(`${at}.id debe ser un id.`);
  }
  if (typeof value['name'] !== 'string') {
    throw new Error(`${at}.name debe ser el nombre de la carpeta.`);
  }

  return { id: value['id'], name: value['name'] };
}

function parseSecret(value: unknown, vaultIndex: number, index: number): BackupSecret {
  const at = `vaults[${vaultIndex}].secrets[${index}]`;
  if (!isRecord(value)) {
    throw new Error(`${at} no es un objeto.`);
  }
  if (typeof value['type'] !== 'string' || !SECRET_TYPES.some((item) => item.value === value['type'])) {
    throw new Error(`${at}.type no es un tipo de secreto válido.`);
  }
  if (typeof value['title'] !== 'string') {
    throw new Error(`${at}.title debe ser el título del secreto.`);
  }
  if (typeof value['favorite'] !== 'boolean') {
    throw new Error(`${at}.favorite debe ser booleano.`);
  }
  if (value['folderId'] !== null && typeof value['folderId'] !== 'string') {
    throw new Error(`${at}.folderId debe ser un id o null.`);
  }
  const payload = parsePayload(value['payload'], at);

  return {
    type: value['type'] as SecretType,
    title: value['title'],
    favorite: value['favorite'],
    folderId: value['folderId'] as string | null,
    payload,
  };
}

/** Payload con las claves conocidas de ADR-013 (+ totp de ADR-015). */
function parsePayload(value: unknown, at: string): SecretPayload {
  if (!isRecord(value)) {
    throw new Error(`${at}.payload debe ser un objeto.`);
  }

  const payload: SecretPayload = {};
  for (const key of ['username', 'password', 'identifier', 'secret', 'notes', 'totp'] as const) {
    const item: unknown = value[key];
    if (item === undefined) {
      continue;
    }
    if (typeof item !== 'string') {
      throw new Error(`${at}.payload.${key} debe ser texto.`);
    }
    payload[key] = item;
  }

  return payload;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
