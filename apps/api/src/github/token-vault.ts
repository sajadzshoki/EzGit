/**
 * AES-256-GCM token sealing for GitHub access tokens at rest
 * (docs/SECURITY.md §2, §6). The key comes from env (dev) / a secret store
 * (production) — never from the database. Ciphertext format:
 * `v1.<base64 iv>.<base64 tag>.<base64 ciphertext>`.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

import { AppError } from '@ezgit/shared-types';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

export class TokenVault {
  readonly #key: Buffer;

  constructor(base64Key: string) {
    const key = Buffer.from(base64Key, 'base64');
    if (key.length !== 32) {
      throw new Error('TokenVault: encryption key must decode to exactly 32 bytes');
    }
    this.#key = key;
  }

  seal(plaintext: string): string {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(ALGORITHM, this.#key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v1.${iv.toString('base64')}.${tag.toString('base64')}.${ciphertext.toString('base64')}`;
  }

  open(sealed: string): string {
    const parts = sealed.split('.');
    if (parts.length !== 4 || parts[0] !== 'v1') {
      throw new AppError('INTERNAL_ERROR', { message: 'TokenVault: malformed sealed value' });
    }
    try {
      const iv = Buffer.from(parts[1]!, 'base64');
      const tag = Buffer.from(parts[2]!, 'base64');
      const ciphertext = Buffer.from(parts[3]!, 'base64');
      const decipher = createDecipheriv(ALGORITHM, this.#key, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    } catch (cause) {
      throw new AppError('INTERNAL_ERROR', {
        message: 'TokenVault: failed to open sealed value (wrong key or corrupted data)',
        cause,
      });
    }
  }
}
