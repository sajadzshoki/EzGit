import { describe, expect, it } from 'vitest';

import { AppError } from '@ezgit/shared-types';

import { TokenVault } from './token-vault.js';

const KEY = Buffer.alloc(32, 7).toString('base64');

describe('TokenVault', () => {
  it('seals and opens a token round-trip', () => {
    const vault = new TokenVault(KEY);
    const sealed = vault.seal('gho_secrettoken123');
    expect(sealed).not.toContain('gho_secrettoken123');
    expect(vault.open(sealed)).toBe('gho_secrettoken123');
  });

  it('produces different ciphertexts per seal (random IV)', () => {
    const vault = new TokenVault(KEY);
    expect(vault.seal('same')).not.toBe(vault.seal('same'));
  });

  it('rejects tampered ciphertext (GCM auth tag)', () => {
    const vault = new TokenVault(KEY);
    const sealed = vault.seal('token');
    const parts = sealed.split('.');
    const flipped = Buffer.from(parts[3]!, 'base64');
    flipped[0] = (flipped[0] ?? 0) ^ 0xff;
    const tampered = `v1.${parts[1]}.${parts[2]}.${flipped.toString('base64')}`;
    expect(() => vault.open(tampered)).toThrow(AppError);
  });

  it('rejects a malformed sealed value', () => {
    const vault = new TokenVault(KEY);
    expect(() => vault.open('not-sealed')).toThrow(AppError);
  });

  it('refuses to construct with a wrong-size key', () => {
    expect(() => new TokenVault(Buffer.alloc(16).toString('base64'))).toThrow(/32 bytes/);
  });
});
