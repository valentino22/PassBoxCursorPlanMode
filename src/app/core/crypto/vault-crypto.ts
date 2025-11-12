import { fromBase64, toBase64 } from '../../shared/utils/base64';

/**
 * VaultCrypto concentrates all Web Crypto interactions so the same logic can
 * back both Angular web and Ionic mobile builds without Angular-specific
 * dependencies.
 *
 * REAL SECURITY NOTE: The algorithms used (PBKDF2 + AES-GCM) mirror
 * industry practice. Review iteration counts or IV sizes per platform
 * performance and compliance needs before production rollout.
 */
export class VaultCrypto {
  private readonly encoder = new TextEncoder();
  private readonly decoder = new TextDecoder();

  constructor(private readonly subtle: SubtleCrypto = crypto.subtle) {}

  generateSalt(length = 16): Uint8Array {
    const salt = new Uint8Array(length);
    crypto.getRandomValues(salt);
    return salt;
  }

  async deriveEncryptionKey(
    password: string,
    salt: Uint8Array,
    iterations: number
  ): Promise<DerivedKeyResult> {
    const baseKey = await this.subtle.importKey(
      'raw',
      this.encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveKey', 'deriveBits']
    );

    const key = await this.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const rawKey = await this.subtle.exportKey('raw', key);
    const keyHashBuffer = await this.subtle.digest('SHA-256', rawKey);
    return { key, rawKey, keyHash: toBase64(keyHashBuffer) };
  }

  async encrypt(plaintext: string, key: CryptoKey): Promise<EncryptedPayload> {
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const ciphertext = await this.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      this.encoder.encode(plaintext)
    );
    return {
      iv: toBase64(iv.buffer),
      ciphertext: toBase64(ciphertext)
    };
  }

  async decrypt(payload: EncryptedPayload, key: CryptoKey): Promise<string> {
    const plaintextBuffer = await this.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(payload.iv) },
      key,
      fromBase64(payload.ciphertext)
    );
    return this.decoder.decode(plaintextBuffer);
  }

  async hashKey(key: CryptoKey): Promise<string> {
    const rawKey = await this.subtle.exportKey('raw', key);
    return this.hashRawKey(rawKey);
  }

  async compareKeyHash(
    rawKey: ArrayBuffer,
    storedHash: string
  ): Promise<boolean> {
    return (await this.hashRawKey(rawKey)) === storedHash;
  }

  private async hashRawKey(rawKey: ArrayBuffer): Promise<string> {
    const hashBuffer = await this.subtle.digest('SHA-256', rawKey);
    return toBase64(hashBuffer);
  }
}

export interface DerivedKeyResult {
  key: CryptoKey;
  keyHash: string;
  rawKey: ArrayBuffer;
}

export interface EncryptedPayload {
  iv: string;
  ciphertext: string;
}
