import { Injectable } from '@angular/core';
import {
  LOCAL_VAULT_STORAGE_KEY,
  PersistedVaultSnapshot
} from './persisted-vault.model';
import { VaultStorage } from './vault-storage';

@Injectable({ providedIn: 'root' })
export class LocalVaultStorageService implements VaultStorage {
  async load(): Promise<PersistedVaultSnapshot | null> {
    const raw = localStorage.getItem(LOCAL_VAULT_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as PersistedVaultSnapshot;
      return parsed;
    } catch (error) {
      console.warn('Failed to parse saved vault; clearing corrupted data', error);
      await this.clear();
      return null;
    }
  }

  async save(snapshot: PersistedVaultSnapshot): Promise<void> {
    localStorage.setItem(LOCAL_VAULT_STORAGE_KEY, JSON.stringify(snapshot));
  }

  async clear(): Promise<void> {
    localStorage.removeItem(LOCAL_VAULT_STORAGE_KEY);
  }
}

/**
 * Future server-sync scenario:
 *
 * export class ApiVaultStorageService implements VaultStorage {
 *   constructor(private readonly http: HttpClient) {}
 *   load() {
 *     return this.http.get<PersistedVaultSnapshot>('/api/vault');
 *   }
 *   save(snapshot: PersistedVaultSnapshot) {
 *     return this.http.put('/api/vault', snapshot);
 *   }
 * }
 *
 * The vault service would receive the storage implementation via DI, making it
 * trivial to swap once a backend is available.
 */
