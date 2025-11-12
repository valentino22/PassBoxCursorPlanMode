import { Injectable } from '@angular/core';
import {
  DerivedKeyResult,
  EncryptedPayload,
  VaultCrypto
} from './vault-crypto';

/**
 * Angular wrapper that exposes VaultCrypto through dependency injection while
 * keeping the underlying implementation framework-agnostic for Ionic reuse.
 */
@Injectable({ providedIn: 'root' })
export class VaultCryptoService {
  private readonly crypto = new VaultCrypto();

  generateSalt(length?: number): Uint8Array {
    return this.crypto.generateSalt(length);
  }

  deriveEncryptionKey(
    password: string,
    salt: Uint8Array,
    iterations: number
  ): Promise<DerivedKeyResult> {
    return this.crypto.deriveEncryptionKey(password, salt, iterations);
  }

  encrypt(plaintext: string, key: CryptoKey): Promise<EncryptedPayload> {
    return this.crypto.encrypt(plaintext, key);
  }

  decrypt(payload: EncryptedPayload, key: CryptoKey): Promise<string> {
    return this.crypto.decrypt(payload, key);
  }

  compareKeyHash(rawKey: ArrayBuffer, storedHash: string): Promise<boolean> {
    return this.crypto.compareKeyHash(rawKey, storedHash);
  }

  hashKey(key: CryptoKey): Promise<string> {
    return this.crypto.hashKey(key);
  }
}
