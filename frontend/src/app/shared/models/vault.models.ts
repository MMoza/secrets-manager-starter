import type { Envelope } from './auth.models';

/**
 * Modelos del contrato openapi.yaml para vaults, carpetas y secretos.
 * Son solo tipos: la validación vive en el servidor y el cifrado en
 * core/crypto. Los `*View` son las versiones ya descifradas que solo
 * existen en memoria (DOMAIN regla 10).
 */

/** Tipo de secreto — openapi SecretType (MODEL.md D4: VARCHAR + enum PHP). */
export type SecretType = 'password' | 'api_key' | 'credential' | 'secure_note' | 'env_var';

/** openapi Vault. */
export interface Vault {
  id: string;
  encryptedName: Envelope;
  createdAt: string;
  updatedAt: string;
}

/** openapi Folder. */
export interface Folder {
  id: string;
  vaultId: string;
  encryptedName: Envelope;
  createdAt: string;
  updatedAt: string;
}

/** openapi Secret — en claro solo metadata estructural (DOMAIN regla 9). */
export interface Secret {
  id: string;
  vaultId: string;
  folderId: string | null;
  type: SecretType;
  favorite: boolean;
  encryptedTitle: Envelope;
  encryptedPayload: Envelope;
  createdAt: string;
  updatedAt: string;
}

/** POST /api/vaults */
export interface CreateVaultRequest {
  id: string;
  encryptedName: Envelope;
}

/** POST /api/folders */
export interface CreateFolderRequest {
  id: string;
  vaultId: string;
  encryptedName: Envelope;
}

/** PUT /api/folders/{folderId} */
export interface RenameFolderRequest {
  encryptedName: Envelope;
}

/** POST /api/secrets */
export interface CreateSecretRequest {
  id: string;
  vaultId: string;
  folderId: string | null;
  type: SecretType;
  favorite: boolean;
  encryptedTitle: Envelope;
  encryptedPayload: Envelope;
}

/** PUT /api/secrets/{secretId} — el id viene del path. */
export interface UpdateSecretRequest extends Omit<CreateSecretRequest, 'id'> {}

/**
 * JSON en claro dentro de encryptedPayload (ADR-013): formulario fijo
 * por tipo — password → username/password/notes; api_key, credential y
 * env_var → identifier/secret/notes; secure_note → notes. El servidor
 * solo ve el ciphertext opaco.
 *
 * `totp` lo añade ADR-015 (enmienda de ADR-013): opcional en las tres
 * formas, guarda el secreto base32 normalizado o, si la URI otpauth
 * traía parámetros no por defecto, la URI normalizada. Ausente = sin
 * TOTP.
 */
export interface SecretPayload {
  username?: string;
  password?: string;
  identifier?: string;
  secret?: string;
  notes?: string;
  totp?: string;
}

/** Vault ya descifrado, en memoria. */
export interface VaultView {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/** Carpeta ya descifrada, en memoria. */
export interface FolderView {
  id: string;
  vaultId: string;
  name: string;
}

/** Secreto ya descifrado, en memoria. */
export interface SecretView {
  id: string;
  vaultId: string;
  folderId: string | null;
  type: SecretType;
  favorite: boolean;
  title: string;
  payload: SecretPayload;
  createdAt: string;
  updatedAt: string;
}

/** Lo que el editor produce antes de cifrar y enviar. */
export interface SecretDraft {
  title: string;
  type: SecretType;
  favorite: boolean;
  folderId: string | null;
  payload: SecretPayload;
}
