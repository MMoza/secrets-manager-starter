import { Service, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Envelope } from '../../shared/models/auth.models';
import type {
  Folder,
  FolderView,
  Secret,
  SecretDraft,
  SecretPayload,
  SecretView,
  Vault,
  VaultView,
} from '../../shared/models/vault.models';
import { Auth } from '../auth/auth';
import { buildBackup, type BackupFile, type BackupVault } from '../backup/backup';
import { CryptoError, buildAad, decryptEnvelope, encryptEnvelope } from '../crypto/envelope';
import { MasterKey } from '../crypto/master-key';
import { unwrapVaultKey } from '../crypto/vault-key';
import { VaultApi } from './vault-api';

/** Estado del vault según lo que ve la UI (signals, ADR-007). */
export type VaultStatus = 'locked' | 'unlocked';

/** Recuentos por vault (UX §5): secretos y carpetas sin descifrar. */
export type VaultStats = { secrets: number; folders: number };

/**
 * Estado y operaciones del vault en cliente. La Vault Key y los datos
 * descifrados viven solo en memoria: bloquear (manual o por inactividad,
 * ADR-013) los limpia por completo, y una recarga es un bloqueo natural.
 *
 * Todo el cifrado/descifrado ocurre aquí con el AAD exacto de ADR-012;
 * el servidor jamás ve plaintext.
 */
@Service()
export class VaultState {
  private readonly api = inject(VaultApi);
  private readonly masterKey = inject(MasterKey);
  private readonly auth = inject(Auth);

  /** Clave viva como campo privado, jamás en un signal ni en storage. */
  private vaultKey: CryptoKey | null = null;

  readonly status = signal<VaultStatus>('locked');
  readonly vaults = signal<VaultView[]>([]);
  readonly activeVault = signal<VaultView | null>(null);
  readonly folders = signal<FolderView[]>([]);
  readonly secrets = signal<SecretView[]>([]);

  /** Conteos por vault id; vacíos hasta llamar a `loadStats` o al bloquear. */
  readonly stats = signal<Record<string, VaultStats>>({});

  constructor() {
    // La pérdida de sesión limpia el vault: nada sensible sobrevive a
    // un logout o a un 401 interceptado (FRONTEND.md)
    effect(() => {
      if (this.auth.status() !== 'authenticated' && this.status() === 'unlocked') {
        this.lock();
      }
    });
  }

  /**
   * Unlock local (ADR-003/013): deriva la Master Key con los encKdf de
   * la sesión, desenvuelve la Vault Key y deja el listado descifrado.
   * No hay ninguna llamada al servidor: el material ya está en sesión.
   */
  async unlock(password: string): Promise<void> {
    if (this.status() === 'unlocked') {
      return;
    }

    const session = this.auth.session();
    if (!session) {
      throw new CryptoError('No hay sesión activa: vuelve a iniciar sesión');
    }

    const master = await this.masterKey.derive(password, session.encKdf);
    this.vaultKey = await unwrapVaultKey(session.wrappedVaultKey, master);
    this.status.set('unlocked');
    await this.loadVaults();
  }

  /** Limpia claves y datos descifrados (auto-lock y logout). */
  lock(): void {
    this.vaultKey = null;
    this.status.set('locked');
    this.vaults.set([]);
    this.activeVault.set(null);
    this.folders.set([]);
    this.secrets.set([]);
    this.stats.set({});
  }

  async loadVaults(): Promise<void> {
    const list = await firstValueFrom(this.api.listVaults());
    this.vaults.set(await Promise.all(list.map((vault) => this.decryptVault(vault))));
  }

  /**
   * Recuenta secretos y carpetas de cada vault leyendo solo metadata
   * (UX §5: los recuentos no necesitan descifrar nada). Son datos
   * cosméticos: si algo falla se conservan los anteriores.
   */
  async loadStats(): Promise<void> {
    try {
      const entries = await Promise.all(
        this.vaults().map(async (vault) => {
          const [folders, secrets] = await Promise.all([
            firstValueFrom(this.api.listFolders(vault.id)),
            firstValueFrom(this.api.listSecrets(vault.id)),
          ]);
          return [vault.id, { secrets: secrets.length, folders: folders.length }] as const;
        }),
      );
      this.stats.set(Object.fromEntries(entries));
    } catch {
      /* Sin red no hay recuentos: la lista de vaults sigue siendo útil. */
    }
  }

  async createVault(name: string): Promise<void> {
    const id = crypto.randomUUID();
    const encryptedName = await encryptEnvelope(
      name,
      this.requireKey(),
      buildAad(id, 'vault_name', id),
    );
    await firstValueFrom(this.api.createVault({ id, encryptedName }));
    await this.loadVaults();
  }

  /**
   * Carga carpetas y secretos de un vault dejándolos descifrados en
   * memoria. Es all-or-nothing: si algo falla, las señales siguen con
   * el estado anterior para no mezclar datos de dos vaults.
   */
  async openVault(vaultId: string): Promise<void> {
    const known = this.vaults().find((vault) => vault.id === vaultId);
    const vault =
      known ?? (await this.decryptVault(await firstValueFrom(this.api.getVault(vaultId))));
    const [folders, secrets] = await Promise.all([
      firstValueFrom(this.api.listFolders(vaultId)),
      firstValueFrom(this.api.listSecrets(vaultId)),
    ]);

    const [folderViews, secretViews] = await Promise.all([
      Promise.all(folders.map((folder) => this.decryptFolder(folder))),
      Promise.all(secrets.map((secret) => this.decryptSecret(secret))),
    ]);

    this.activeVault.set(vault);
    this.folders.set(folderViews);
    this.secrets.set(secretViews);
  }

  /** Crea el secreto y devuelve su id para poder seleccionarlo al instante. */
  async createSecret(vaultId: string, draft: SecretDraft): Promise<string> {
    const id = crypto.randomUUID();
    const { encryptedTitle, encryptedPayload } = await this.seal(id, vaultId, draft);

    await firstValueFrom(
      this.api.createSecret({
        id,
        vaultId,
        folderId: draft.folderId,
        type: draft.type,
        favorite: draft.favorite,
        encryptedTitle,
        encryptedPayload,
      }),
    );
    await this.refreshSecrets(vaultId);
    return id;
  }

  async updateSecret(secretId: string, draft: SecretDraft): Promise<void> {
    const current = this.secrets().find((secret) => secret.id === secretId);
    if (!current) {
      throw new Error('El secreto ya no está en este vault');
    }

    // Mover de carpeta o de tipo no cambia el AAD; cambiar de vault sí
    // (ADR-005) y la UI de Phase 5 no permite mover entre vaults, así
    // que el vaultId actual es el correcto.
    const { encryptedTitle, encryptedPayload } = await this.seal(secretId, current.vaultId, draft);

    await firstValueFrom(
      this.api.updateSecret(secretId, {
        vaultId: current.vaultId,
        folderId: draft.folderId,
        type: draft.type,
        favorite: draft.favorite,
        encryptedTitle,
        encryptedPayload,
      }),
    );
    await this.refreshSecrets(current.vaultId);
  }

  async deleteSecret(secretId: string): Promise<void> {
    await firstValueFrom(this.api.deleteSecret(secretId));
    this.secrets.update((list) => list.filter((secret) => secret.id !== secretId));
  }

  async createFolder(vaultId: string, name: string): Promise<void> {
    const id = crypto.randomUUID();
    const encryptedName = await encryptEnvelope(
      name,
      this.requireKey(),
      buildAad(id, 'folder_name', vaultId),
    );
    await firstValueFrom(this.api.createFolder({ id, vaultId, encryptedName }));
    await this.refreshFolders(vaultId);
  }

  async renameFolder(folderId: string, name: string): Promise<void> {
    const folder = this.folders().find((item) => item.id === folderId);
    if (!folder) {
      throw new Error('La carpeta ya no está en este vault');
    }

    const encryptedName = await encryptEnvelope(
      name,
      this.requireKey(),
      buildAad(folderId, 'folder_name', folder.vaultId),
    );
    await firstValueFrom(this.api.renameFolder(folderId, { encryptedName }));
    await this.refreshFolders(folder.vaultId);
  }

  /** Borra la carpeta; el servidor devuelve sus secretos a la raíz. */
  async deleteFolder(folderId: string): Promise<void> {
    const folder = this.folders().find((item) => item.id === folderId);
    await firstValueFrom(this.api.deleteFolder(folderId));
    if (folder) {
      await Promise.all([this.refreshFolders(folder.vaultId), this.refreshSecrets(folder.vaultId)]);
    }
  }

  /**
   * Backup completo en claro (ADR-015.3): recorre todos los vaults,
   * descifra carpetas y secretos con la Vault Key viva y devuelve la
   * forma del archivo. Exige unlock: sin clave no hay nada que leer.
   */
  async exportBackup(): Promise<BackupFile> {
    this.requireKey();

    const vaults: BackupVault[] = [];
    for (const vault of this.vaults()) {
      const [folders, secrets] = await Promise.all([
        firstValueFrom(this.api.listFolders(vault.id)),
        firstValueFrom(this.api.listSecrets(vault.id)),
      ]);

      vaults.push({
        name: vault.name,
        folders: await Promise.all(
          folders.map(async (folder) => ({
            id: folder.id,
            name: (await this.decryptFolder(folder)).name,
          })),
        ),
        secrets: await Promise.all(
          secrets.map(async (secret) => {
            const view = await this.decryptSecret(secret);
            return {
              type: view.type,
              title: view.title,
              favorite: view.favorite,
              folderId: view.folderId,
              payload: view.payload,
            };
          }),
        ),
      });
    }

    return buildBackup(vaults);
  }

  /**
   * Importa un backup creando recursos NUEVOS con ids UUIDv4 del
   * cliente (ADR-015.3): sin fusionar, duplicar es lo esperado. Las
   * carpetas se remapean a sus ids nuevos y, si una referencia no
   * existe, el secreto cae a la raíz. `onProgress` informa «n de m».
   */
  async importBackup(
    backup: BackupFile,
    onProgress?: (done: number, total: number) => void,
  ): Promise<{ vaults: number; folders: number; secrets: number }> {
    const key = this.requireKey();
    const total = backup.vaults.reduce(
      (count, item) => count + 1 + item.folders.length + item.secrets.length,
      0,
    );
    let done = 0;
    const tick = (): void => {
      done += 1;
      onProgress?.(done, total);
    };

    for (const item of backup.vaults) {
      const vaultId = crypto.randomUUID();
      await firstValueFrom(
        this.api.createVault({
          id: vaultId,
          encryptedName: await encryptEnvelope(
            item.name,
            key,
            buildAad(vaultId, 'vault_name', vaultId),
          ),
        }),
      );
      tick();

      const folderIds = new Map<string, string>();
      for (const folder of item.folders) {
        const id = crypto.randomUUID();
        await firstValueFrom(
          this.api.createFolder({
            id,
            vaultId,
            encryptedName: await encryptEnvelope(
              folder.name,
              key,
              buildAad(id, 'folder_name', vaultId),
            ),
          }),
        );
        folderIds.set(folder.id, id);
        tick();
      }

      for (const secret of item.secrets) {
        const id = crypto.randomUUID();
        const draft: SecretDraft = {
          title: secret.title,
          type: secret.type,
          favorite: secret.favorite,
          folderId: (secret.folderId ? folderIds.get(secret.folderId) : undefined) ?? null,
          payload: secret.payload,
        };
        const { encryptedTitle, encryptedPayload } = await this.seal(id, vaultId, draft);
        await firstValueFrom(
          this.api.createSecret({
            id,
            vaultId,
            folderId: draft.folderId,
            type: draft.type,
            favorite: draft.favorite,
            encryptedTitle,
            encryptedPayload,
          }),
        );
        tick();
      }
    }

    await this.loadVaults();

    return {
      vaults: backup.vaults.length,
      folders: backup.vaults.reduce((count, item) => count + item.folders.length, 0),
      secrets: backup.vaults.reduce((count, item) => count + item.secrets.length, 0),
    };
  }

  /** Cifra título y payload con el AAD del registro (ADR-012). */
  private async seal(
    secretId: string,
    vaultId: string,
    draft: SecretDraft,
  ): Promise<{ encryptedTitle: Envelope; encryptedPayload: Envelope }> {
    const key = this.requireKey();
    const [encryptedTitle, encryptedPayload] = await Promise.all([
      encryptEnvelope(draft.title, key, buildAad(secretId, 'title', vaultId)),
      encryptEnvelope(JSON.stringify(draft.payload), key, buildAad(secretId, 'payload', vaultId)),
    ]);
    return { encryptedTitle, encryptedPayload };
  }

  private async refreshFolders(vaultId: string): Promise<void> {
    const folders = await firstValueFrom(this.api.listFolders(vaultId));
    this.folders.set(await Promise.all(folders.map((folder) => this.decryptFolder(folder))));
  }

  private async refreshSecrets(vaultId: string): Promise<void> {
    const secrets = await firstValueFrom(this.api.listSecrets(vaultId));
    this.secrets.set(await Promise.all(secrets.map((secret) => this.decryptSecret(secret))));
  }

  private async decryptVault(vault: Vault): Promise<VaultView> {
    const name = await decryptEnvelope(
      vault.encryptedName,
      this.requireKey(),
      buildAad(vault.id, 'vault_name', vault.id),
    );
    return { id: vault.id, name, createdAt: vault.createdAt, updatedAt: vault.updatedAt };
  }

  private async decryptFolder(folder: Folder): Promise<FolderView> {
    const name = await decryptEnvelope(
      folder.encryptedName,
      this.requireKey(),
      buildAad(folder.id, 'folder_name', folder.vaultId),
    );
    return { id: folder.id, vaultId: folder.vaultId, name };
  }

  private async decryptSecret(secret: Secret): Promise<SecretView> {
    const key = this.requireKey();
    const [title, payloadJson] = await Promise.all([
      decryptEnvelope(secret.encryptedTitle, key, buildAad(secret.id, 'title', secret.vaultId)),
      decryptEnvelope(secret.encryptedPayload, key, buildAad(secret.id, 'payload', secret.vaultId)),
    ]);

    return {
      id: secret.id,
      vaultId: secret.vaultId,
      folderId: secret.folderId,
      type: secret.type,
      favorite: secret.favorite,
      title,
      payload: this.parsePayload(payloadJson),
      createdAt: secret.createdAt,
      updatedAt: secret.updatedAt,
    };
  }

  private parsePayload(json: string): SecretPayload {
    try {
      return JSON.parse(json) as SecretPayload;
    } catch (error) {
      throw new CryptoError('El contenido del secreto está corrupto', { cause: error });
    }
  }

  private requireKey(): CryptoKey {
    if (!this.vaultKey) {
      throw new CryptoError('El vault está bloqueado');
    }
    return this.vaultKey;
  }
}
