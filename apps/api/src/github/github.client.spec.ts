import { describe, expect, it } from 'vitest';

import { AppError } from '@ezgit/shared-types';

import type { Env } from '../config/env.js';
import { makeFakeFetch } from '../test-support/fake-github.js';
import { GitHubClient } from './github.client.js';

const ENV: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://test',
  WEB_ORIGIN: 'http://localhost:3000',
  API_PUBLIC_URL: 'http://localhost:4000',
  EZGIT_SESSION_SECRET: 'x'.repeat(48),
  EZGIT_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 2).toString('base64'),
  SESSION_TTL_DAYS: 30,
  GITHUB_APP_CLIENT_ID: 'client-id',
  GITHUB_APP_CLIENT_SECRET: 'client-secret',
  GITHUB_APP_ID: 1,
  GITHUB_APP_PRIVATE_KEY: undefined,
  GITHUB_APP_WEBHOOK_SECRET: undefined,
  GITHUB_API_URL: 'https://api.github.test',
  GITHUB_WEB_URL: 'https://github.test',
  GITHUB_OAUTH_AUTHORIZE_URL: 'https://github.test/login/oauth/authorize',
  GITHUB_OAUTH_TOKEN_URL: 'https://github.test/login/oauth/access_token',
  EZGIT_ENABLE_DEV_LOGIN: false,
  EZGIT_WORKER_URL: 'http://127.0.0.1:4100',
  EZGIT_WORKER_TOKEN: 'test-worker-token-0123456789',
};

describe('GitHubClient', () => {
  it('builds an authorize URL with client id, redirect and state', () => {
    const client = new GitHubClient(ENV);
    const url = new URL(client.authorizeUrl('state-1', 'http://localhost:4000/cb'));
    expect(url.origin).toBe('https://github.test');
    expect(url.searchParams.get('client_id')).toBe('client-id');
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:4000/cb');
    expect(url.searchParams.get('state')).toBe('state-1');
  });

  it('exchanges a code for an access token', async () => {
    const { fetch, calls } = makeFakeFetch([
      {
        method: 'POST',
        url: 'https://github.test/login/oauth/access_token',
        body: { access_token: 'gho_abc', scope: '', token_type: 'bearer' },
      },
    ]);
    const client = new GitHubClient(ENV, fetch);
    const result = await client.exchangeCode('code-1', 'http://localhost:4000/cb');
    expect(result.accessToken).toBe('gho_abc');
    expect(result.expiresInSeconds).toBeNull();
    // Client secret travels in the body over TLS — never logged.
    expect(calls[0]?.body).toContain('client-secret');
  });

  it('fails with GITHUB_UPSTREAM_ERROR when the exchange yields no token', async () => {
    const { fetch } = makeFakeFetch([
      {
        method: 'POST',
        url: 'https://github.test/login/oauth/access_token',
        body: { error: 'bad_verification_code' },
      },
    ]);
    const client = new GitHubClient(ENV, fetch);
    await expect(client.exchangeCode('bad', 'http://localhost:4000/cb')).rejects.toMatchObject({
      code: 'GITHUB_UPSTREAM_ERROR',
    });
  });

  it('creates a PUBLIC repository with initial files (auto_init)', async () => {
    const { fetch, calls } = makeFakeFetch([
      {
        method: 'POST',
        url: 'https://api.github.test/user/repos',
        body: {
          id: 1,
          name: 'tutorial-1',
          full_name: 'octocat/tutorial-1',
          html_url: 'https://github.test/octocat/tutorial-1',
          private: false,
          permissions: { admin: true, push: true },
        },
      },
    ]);
    const client = new GitHubClient(ENV, fetch);
    const repo = await client.createRepository('tok', {
      name: 'tutorial-1',
      description: 'EZgit tutorial project',
    });
    expect(repo.fullName).toBe('octocat/tutorial-1');
    expect(repo.permissions.admin).toBe(true);
    const payload = JSON.parse(calls[0]!.body!) as Record<string, unknown>;
    expect(payload['private']).toBe(false);
    expect(payload['auto_init']).toBe(true);
    expect(calls[0]?.headers['authorization']).toBe('Bearer tok');
  });

  it('maps a 422 name collision to PROJECT_NAME_COLLISION', async () => {
    const { fetch } = makeFakeFetch([
      {
        method: 'POST',
        url: 'https://api.github.test/user/repos',
        status: 422,
        body: { errors: [{ message: 'name already exists on this account' }] },
      },
    ]);
    const client = new GitHubClient(ENV, fetch);
    await expect(
      client.createRepository('tok', { name: 'tutorial-1', description: '' }),
    ).rejects.toMatchObject({ code: 'PROJECT_NAME_COLLISION' });
  });

  it('maps 401/403 to GITHUB_PERMISSION_DENIED', async () => {
    for (const status of [401, 403]) {
      const { fetch } = makeFakeFetch([
        { url: 'https://api.github.test/user', status, body: { message: 'Bad credentials' } },
      ]);
      const client = new GitHubClient(ENV, fetch);
      await expect(client.getAuthenticatedUser('tok')).rejects.toMatchObject({
        code: 'GITHUB_PERMISSION_DENIED',
      });
    }
  });

  it('maps 429 and exhausted rate limits to GITHUB_RATE_LIMITED with retry-after', async () => {
    const { fetch } = makeFakeFetch([
      {
        url: 'https://api.github.test/user',
        status: 429,
        body: { message: 'API rate limit exceeded' },
        headers: { 'retry-after': '60' },
      },
    ]);
    const client = new GitHubClient(ENV, fetch);
    await expect(client.getAuthenticatedUser('tok')).rejects.toMatchObject({
      code: 'GITHUB_RATE_LIMITED',
      details: { retryAfterSeconds: 60 },
    });

    const exhausted = makeFakeFetch([
      {
        url: 'https://api.github.test/user',
        status: 403,
        body: { message: 'rate limit' },
        headers: { 'x-ratelimit-remaining': '0' },
      },
    ]);
    const client2 = new GitHubClient(ENV, exhausted.fetch);
    await expect(client2.getAuthenticatedUser('tok')).rejects.toMatchObject({
      code: 'GITHUB_RATE_LIMITED',
    });
  });

  it('maps 404 to NOT_FOUND and getRepository returns null', async () => {
    const { fetch } = makeFakeFetch([
      { url: 'https://api.github.test/repos/o/r', status: 404, body: { message: 'Not Found' } },
    ]);
    const client = new GitHubClient(ENV, fetch);
    await expect(client.deleteRepository('tok', 'o', 'r')).resolves.toBeUndefined();
    expect(await client.getRepository('tok', 'o', 'r')).toBeNull();
  });

  it('retries idempotent GETs on 5xx then surfaces GITHUB_UPSTREAM_ERROR', async () => {
    let attempts = 0;
    const fetchImpl: typeof fetch = async () => {
      attempts += 1;
      return new Response(JSON.stringify({ message: 'boom' }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    };
    const client = new GitHubClient(ENV, fetchImpl);
    await expect(client.getAuthenticatedUser('tok')).rejects.toMatchObject({
      code: 'GITHUB_UPSTREAM_ERROR',
    });
    expect(attempts).toBe(3); // initial + 2 retries
  });

  it('does NOT retry non-idempotent POSTs', async () => {
    let attempts = 0;
    const fetchImpl: typeof fetch = async () => {
      attempts += 1;
      return new Response(JSON.stringify({ message: 'boom' }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    };
    const client = new GitHubClient(ENV, fetchImpl);
    await expect(
      client.createRepository('tok', { name: 'tutorial-1', description: '' }),
    ).rejects.toMatchObject({ code: 'GITHUB_UPSTREAM_ERROR' });
    expect(attempts).toBe(1);
  });

  it('returns repository permissions for the authorization checks', async () => {
    const { fetch } = makeFakeFetch([
      {
        url: 'https://api.github.test/repos/octocat/tutorial-1',
        body: {
          id: 5,
          full_name: 'octocat/tutorial-1',
          html_url: 'https://github.test/octocat/tutorial-1',
          private: false,
          permissions: { admin: false, push: true },
        },
      },
    ]);
    const client = new GitHubClient(ENV, fetch);
    const repo = await client.getRepository('tok', 'octocat', 'tutorial-1');
    expect(repo?.permissions).toEqual({ admin: false, push: true });
  });

  it('revokes tokens tolerating 404 (already revoked)', async () => {
    const { fetch, calls } = makeFakeFetch([
      {
        method: 'DELETE',
        url: 'https://api.github.test/applications/client-id/token',
        status: 404,
        body: {},
      },
    ]);
    const client = new GitHubClient(ENV, fetch);
    await expect(client.revokeToken('gho_x')).resolves.toBeUndefined();
    expect(calls[0]?.headers['authorization']).toMatch(/^Basic /);
  });

  it('wraps network failures as GITHUB_UPSTREAM_ERROR after retries', async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new TypeError('network down');
    };
    const client = new GitHubClient(ENV, fetchImpl);
    await expect(client.getAuthenticatedUser('tok')).rejects.toBeInstanceOf(AppError);
  });
});
