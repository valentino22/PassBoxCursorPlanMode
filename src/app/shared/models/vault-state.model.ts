import { VaultConfig } from './vault-config.model';
import { VaultEntry } from './vault-entry.model';

export interface VaultState {
  userId: string;
  entries: VaultEntry[];
  config: VaultConfig;
  updatedAt: string;
}
