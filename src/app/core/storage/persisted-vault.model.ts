import { VaultConfig } from '../../shared/models/vault-config.model';
import { EncryptedPayload } from '../crypto/vault-crypto';

export interface PersistedVaultSnapshot {
  version: number;
  userId: string;
  iterations: number;
  masterSalt: string;
  masterKeyHash: string;
  encryptedVault?: EncryptedPayload;
  updatedAt: string;
  config: VaultConfig;
}

export const LOCAL_VAULT_STORAGE_KEY = 'passbox:vault';
