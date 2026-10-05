import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type {
  CreateFolderRequest,
  CreateSecretRequest,
  CreateVaultRequest,
  Folder,
  RenameFolderRequest,
  Secret,
  UpdateSecretRequest,
  Vault,
} from '../../shared/models/vault.models';

const BASE = '/api';

/**
 * Acceso HTTP a los endpoints de vaults, secretos y carpetas de
 * openapi.yaml. Este servicio es el único que conoce las rutas; el
 * estado y el descifrado viven en VaultState.
 */
@Service()
export class VaultApi {
  private readonly http = inject(HttpClient);

  listVaults() {
    return this.http.get<Vault[]>(`${BASE}/vaults`);
  }

  getVault(vaultId: string) {
    return this.http.get<Vault>(`${BASE}/vaults/${vaultId}`);
  }

  createVault(payload: CreateVaultRequest) {
    return this.http.post<Vault>(`${BASE}/vaults`, payload);
  }

  /** El listado se segmenta por vault; el resto de filtros son cliente. */
  listSecrets(vaultId: string) {
    return this.http.get<Secret[]>(`${BASE}/secrets`, { params: { vaultId } });
  }

  getSecret(secretId: string) {
    return this.http.get<Secret>(`${BASE}/secrets/${secretId}`);
  }

  createSecret(payload: CreateSecretRequest) {
    return this.http.post<Secret>(`${BASE}/secrets`, payload);
  }

  updateSecret(secretId: string, payload: UpdateSecretRequest) {
    return this.http.put<Secret>(`${BASE}/secrets/${secretId}`, payload);
  }

  deleteSecret(secretId: string) {
    return this.http.delete<void>(`${BASE}/secrets/${secretId}`);
  }

  listFolders(vaultId: string) {
    return this.http.get<Folder[]>(`${BASE}/folders`, { params: { vaultId } });
  }

  createFolder(payload: CreateFolderRequest) {
    return this.http.post<Folder>(`${BASE}/folders`, payload);
  }

  renameFolder(folderId: string, payload: RenameFolderRequest) {
    return this.http.put<Folder>(`${BASE}/folders/${folderId}`, payload);
  }

  deleteFolder(folderId: string) {
    return this.http.delete<void>(`${BASE}/folders/${folderId}`);
  }
}
