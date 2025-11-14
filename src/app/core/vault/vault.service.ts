import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { VaultCryptoService } from '../crypto/vault-crypto.service';
import { PersistedVaultSnapshot } from '../storage/persisted-vault.model';
import { VAULT_STORAGE } from '../storage/vault-storage';
import { VaultEntry } from '../../shared/models/vault-entry.model';
import { VaultState } from '../../shared/models/vault-state.model';
import { VaultConfig } from '../../shared/models/vault-config.model';
import { User } from '../../shared/models/user.model';
import { fromBase64, toBase64 } from '../../shared/utils/base64';

const VAULT_VERSION = 1;
const DEFAULT_AUTO_LOCK_MINUTES = 5;
const DEFAULT_CONFIG: VaultConfig = {
  autoLockMinutes: DEFAULT_AUTO_LOCK_MINUTES,
  biometricUnlockEnabled: false
};
const DERIVATION_ITERATIONS = 250_000;
const LOCAL_USER: User = {
  id: 'local-user',
  displayName: 'Local Vault'
};

interface VaultRuntimeState {
  unlocked: boolean;
  user: User;
  entries: VaultEntry[];
  config: VaultConfig;
  cryptoKey: CryptoKey | null;
  salt: string | null;
  iterations: number;
  updatedAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class VaultService {
  private readonly crypto = inject(VaultCryptoService);
  private readonly storage = inject(VAULT_STORAGE);
  private readonly router = inject(Router);

  private readonly state = signal<VaultRuntimeState>({
    unlocked: false,
    user: LOCAL_USER,
    entries: [],
    config: { ...DEFAULT_CONFIG },
    cryptoKey: null,
    salt: null,
    iterations: DERIVATION_ITERATIONS,
    updatedAt: null
  });

  private autoLockHandle: number | null = null;

  readonly unlockedSignal = computed(() => this.state().unlocked);
  readonly entriesSignal = computed(() => this.state().entries);
  readonly configSignal = computed(() => this.state().config);
  readonly userLabelSignal = computed(() => this.state().user.displayName);

  isUnlocked(): boolean {
    return this.state().unlocked;
  }

  async hasStoredVault(): Promise<boolean> {
    const snapshot = await this.storage.load();
    return snapshot !== null;
  }

  async initializeMasterPassword(password: string): Promise<void> {
    const existing = await this.storage.load();
    if (existing) {
      throw new Error('Vault already initialized');
    }

    const salt = this.crypto.generateSalt();
    const { key, keyHash } = await this.crypto.deriveEncryptionKey(
      password,
      salt,
      DERIVATION_ITERATIONS
    );

    const initialState: VaultState = {
      userId: LOCAL_USER.id,
      entries: [],
      config: { ...DEFAULT_CONFIG },
      updatedAt: new Date().toISOString()
    };

    const encryptedVault = await this.crypto.encrypt(
      JSON.stringify(initialState),
      key
    );

    const snapshot: PersistedVaultSnapshot = {
      version: VAULT_VERSION,
      userId: LOCAL_USER.id,
      iterations: DERIVATION_ITERATIONS,
      masterSalt: toBase64(salt),
      masterKeyHash: keyHash,
      encryptedVault,
      updatedAt: initialState.updatedAt,
      config: initialState.config
    };

    await this.storage.save(snapshot);
    await this.unlock(password);
  }

  async unlock(password: string): Promise<void> {
    const snapshot = await this.storage.load();
    if (!snapshot) {
      throw new Error('Vault not initialized');
    }

    const salt = fromBase64(snapshot.masterSalt);
    const { key, rawKey } = await this.crypto.deriveEncryptionKey(
      password,
      salt,
      snapshot.iterations
    );

    const matches = await this.crypto.compareKeyHash(
      rawKey,
      snapshot.masterKeyHash
    );
    if (!matches) {
      throw new Error('Invalid master password');
    }

    let vaultState: VaultState = {
      userId: LOCAL_USER.id,
      entries: [],
      config: snapshot.config,
      updatedAt: snapshot.updatedAt
    };

    if (snapshot.encryptedVault) {
      const decrypted = await this.crypto.decrypt(snapshot.encryptedVault, key);
      vaultState = JSON.parse(decrypted) as VaultState;
    }

    const normalizedConfig = this.normalizeConfig(vaultState.config);

    this.state.set({
      unlocked: true,
      user: LOCAL_USER,
      entries: vaultState.entries,
      config: normalizedConfig,
      cryptoKey: key,
      salt: snapshot.masterSalt,
      iterations: snapshot.iterations,
      updatedAt: vaultState.updatedAt
    });

    this.scheduleAutoLock();
  }

  lock(): void {
    this.clearAutoLockTimer();
    this.state.update((current) => ({
      ...current,
      unlocked: false,
      entries: [],
      cryptoKey: null,
      salt: null,
      iterations: DERIVATION_ITERATIONS,
      updatedAt: null
    }));
    this.router.navigateByUrl('/');
  }

  markActivity(): void {
    if (!this.state().unlocked) {
      return;
    }
    this.scheduleAutoLock();
  }

  async saveEntry(entry: VaultEntry): Promise<void> {
    this.ensureUnlocked();
    const entries = [...this.state().entries];
    const index = entries.findIndex((item) => item.id === entry.id);
    if (index === -1) {
      entries.push(entry);
    } else {
      entries[index] = entry;
    }
    await this.persist(entries, this.state().config);
  }

  async createEntry(
    partial: Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<VaultEntry> {
    this.ensureUnlocked();
    const now = new Date().toISOString();
    const entry: VaultEntry = {
      id: this.generateId(),
      createdAt: now,
      updatedAt: now,
      ...partial
    };
    await this.persist(
      [...this.state().entries, entry],
      this.state().config
    );
    return entry;
  }

  async deleteEntry(entryId: string): Promise<void> {
    this.ensureUnlocked();
    const filtered = this.state()
      .entries.filter((entry) => entry.id !== entryId);
    await this.persist(filtered, this.state().config);
  }

  async updateEntry(
    entryId: string,
    changes: Partial<Omit<VaultEntry, 'id' | 'createdAt'>>
  ): Promise<void> {
    this.ensureUnlocked();
    const entries = this.state().entries.map((entry) =>
      entry.id === entryId
        ? {
            ...entry,
            ...changes,
            updatedAt: new Date().toISOString()
          }
        : entry
    );
    await this.persist(entries, this.state().config);
  }

  getEntry(entryId: string): VaultEntry | undefined {
    return this.state().entries.find((entry) => entry.id === entryId);
  }

  async updateConfig(config: VaultConfig): Promise<void> {
    this.ensureUnlocked();
    await this.persist(
      this.state().entries,
      this.normalizeConfig(config)
    );
    this.scheduleAutoLock();
  }

  async clearAll(): Promise<void> {
    await this.storage.clear();
    this.lock();
  }

  private async persist(
    entries: VaultEntry[],
    config: VaultConfig
  ): Promise<void> {
    this.ensureUnlocked();
    const key = this.state().cryptoKey;
    const salt = this.state().salt;
    if (!key) {
      throw new Error('Vault key missing');
    }
    if (!salt) {
      throw new Error('Vault salt missing');
    }

    const normalizedConfig = this.normalizeConfig(config);

    const vaultState: VaultState = {
      userId: LOCAL_USER.id,
      entries,
      config: normalizedConfig,
      updatedAt: new Date().toISOString()
    };

    const encryptedVault = await this.crypto.encrypt(
      JSON.stringify(vaultState),
      key
    );

    const snapshot: PersistedVaultSnapshot = {
      version: VAULT_VERSION,
      userId: LOCAL_USER.id,
      iterations: this.state().iterations,
      masterSalt: salt,
      masterKeyHash: await this.crypto.hashKey(key),
      encryptedVault,
      updatedAt: vaultState.updatedAt,
      config: normalizedConfig
    };

    await this.storage.save(snapshot);
    this.state.set({
      unlocked: true,
      user: LOCAL_USER,
      entries,
      config: normalizedConfig,
      cryptoKey: key,
      salt: snapshot.masterSalt,
      iterations: snapshot.iterations,
      updatedAt: vaultState.updatedAt
    });
    this.scheduleAutoLock();
  }

  private ensureUnlocked(): void {
    if (!this.state().unlocked) {
      throw new Error('Vault is locked');
    }
  }

  private generateId(): string {
    if (typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    // Fallback for environments lacking Web Crypto UUID support
    // (e.g. older embedded WebViews that Ionic might target). Not
    // cryptographically strong, but acceptable as a unique identifier.
    return `vault-${Math.random().toString(36).slice(2, 11)}`;
  }

  private scheduleAutoLock(): void {
    this.clearAutoLockTimer();
    const minutes = this.state().config.autoLockMinutes;
    const timeout = Math.max(minutes, 1) * 60 * 1000;
    // DEMO NOTE: Auto-lock is enforced client-side. A backend-enabled
    // version should expire tokens or sessions server-side as well.
    this.autoLockHandle = window.setTimeout(() => this.lock(), timeout);
  }

  private clearAutoLockTimer(): void {
    if (this.autoLockHandle !== null) {
      window.clearTimeout(this.autoLockHandle);
      this.autoLockHandle = null;
    }
  }

  private normalizeConfig(
    config?: Partial<VaultConfig> | null
  ): VaultConfig {
    return {
      autoLockMinutes:
        config?.autoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES,
      biometricUnlockEnabled:
        config?.biometricUnlockEnabled ?? false
    };
  }
}
