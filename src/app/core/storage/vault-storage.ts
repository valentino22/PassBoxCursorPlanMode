import { InjectionToken } from '@angular/core';
import { PersistedVaultSnapshot } from './persisted-vault.model';

/**
 * Abstraction allowing the vault to plug into local storage today.
 * A future ApiVaultStorageService can implement this for server sync.
 */
export interface VaultStorage {
  load(): Promise<PersistedVaultSnapshot | null>;
  save(snapshot: PersistedVaultSnapshot): Promise<void>;
  clear(): Promise<void>;
}

export const VAULT_STORAGE = new InjectionToken<VaultStorage>(
  'VAULT_STORAGE'
);
