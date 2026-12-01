import { describe, expect, it } from 'vitest';

import { loadEnv } from './env.js';

const VALID: NodeJS.ProcessEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/ezgit',
  EZGIT_SESSION_SECRET: 'x'.repeat(48),
  EZGIT_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  GITHUB_APP_CLIENT_ID: 'client-id',
  GITHUB_APP_CLIENT_SECRET: 'client-secret',
};

describe('loadEnv', () => {
  it('parses a valid environment with defaults', () => {
    const env = loadEnv(VALID);
    expect(env.PORT).toBe(4000);
    expect(env.WEB_ORIGIN).toBe('http://localhost:3000');
    expect(env.SESSION_TTL_DAYS).toBe(30);
    expect(env.EZGIT_ENABLE_DEV_LOGIN).toBe(false);
  });

  it('rejects a short session secret', () => {
    expect(() => loadEnv({ ...VALID, EZGIT_SESSION_SECRET: 'short' })).toThrow(
      /EZGIT_SESSION_SECRET/,
    );
  });

  it('rejects an encryption key that is not 32 bytes', () => {
    expect(() =>
      loadEnv({ ...VALID, EZGIT_TOKEN_ENCRYPTION_KEY: Buffer.alloc(16).toString('base64') }),
    ).toThrow(/EZGIT_TOKEN_ENCRYPTION_KEY/);
  });

  it('requires GitHub credentials', () => {
    expect(() => loadEnv({ ...VALID, GITHUB_APP_CLIENT_SECRET: '' })).toThrow(
      /GITHUB_APP_CLIENT_SECRET/,
    );
  });

  it('parses booleanish dev-login flags', () => {
    expect(loadEnv({ ...VALID, EZGIT_ENABLE_DEV_LOGIN: '1' }).EZGIT_ENABLE_DEV_LOGIN).toBe(true);
    expect(loadEnv({ ...VALID, EZGIT_ENABLE_DEV_LOGIN: 'true' }).EZGIT_ENABLE_DEV_LOGIN).toBe(true);
    expect(loadEnv({ ...VALID, EZGIT_ENABLE_DEV_LOGIN: 'false' }).EZGIT_ENABLE_DEV_LOGIN).toBe(
      false,
    );
  });
});
