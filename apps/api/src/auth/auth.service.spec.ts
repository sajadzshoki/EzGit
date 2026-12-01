import { describe, expect, it } from 'vitest';

import { AppError } from '@ezgit/shared-types';

import type { Env } from '../config/env.js';
import { GitHubClient } from '../github/github.client.js';
import { TokenVault } from '../github/token-vault.js';
import { makeFakeFetch } from '../test-support/fake-github.js';
import { FakeDatabase } from '../test-support/fake-database.js';
import { AuthService } from './auth.service.js';
import { SessionService } from './session.service.js';

const ENV: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://test',
  WEB_ORIGIN: 'http://localhost:3000',
  API_PUBLIC_URL: 'http://localhost:4000',
  EZGIT_SESSION_SECRET: 'x'.repeat(48),
  EZGIT_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 3).toString('base64'),
  SESSION_TTL_DAYS: 30,
  GITHUB_APP_CLIENT_ID: 'client-id',
  GITHUB_APP_CLIENT_SECRET: 'client-secret',
  GITHUB_APP_ID: undefined,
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

const GITHUB_ROUTES = [
  {
    method: 'POST',
    url: 'https://github.test/login/oauth/access_token',
    body: { access_token: 'gho_secret', expires_in: 3600, scope: '' },
  },
  {
    url: 'https://api.github.test/user',
    body: { id: 42, login: 'octocat', avatar_url: 'https://img.test/octo.png', name: 'The Octo' },
  },
];

function setup() {
  const db = new FakeDatabase();
  const vault = new TokenVault(ENV.EZGIT_TOKEN_ENCRYPTION_KEY);
  const { fetch, calls } = makeFakeFetch(GITHUB_ROUTES);
  const github = new GitHubClient(ENV, fetch);
  const sessions = new SessionService(db, 30);
  const auth = new AuthService(ENV, db, github, vault, sessions);
  return { db, vault, github, sessions, auth, calls };
}

describe('AuthService', () => {
  it('signs in a new user via OAuth: identity, workspace, preferences, sealed token', async () => {
    const { db, vault, auth } = setup();

    const signedIn = await auth.handleOAuthCallback('code-1');

    expect(signedIn.user.displayName).toBe('The Octo');
    const connection = db.connections.get(signedIn.user.id)!;
    expect(connection.githubLogin).toBe('octocat');
    expect(connection.encryptedAccessToken).not.toContain('gho_secret');
    expect(vault.open(connection.encryptedAccessToken!)).toBe('gho_secret');
    expect(connection.tokenExpiresAt).toBeInstanceOf(Date);
    expect(db.workspaces.size).toBe(1);
    expect(db.preferences.get(signedIn.user.id)).toBeDefined();
  });

  it('re-uses the EZgit identity on repeat sign-in (reconnect refreshes the token)', async () => {
    const { db, auth } = setup();

    const first = await auth.handleOAuthCallback('code-1');
    const second = await auth.handleOAuthCallback('code-2');

    expect(second.user.id).toBe(first.user.id);
    expect(db.users.size).toBe(1);
    // A fresh EZgit session per sign-in.
    expect(second.sessionToken).not.toBe(first.sessionToken);
    expect(db.sessions.size).toBe(2);
  });

  it('reports session info with connection state', async () => {
    const { auth, sessions } = setup();
    const signedIn = await auth.handleOAuthCallback('code-1');
    const session = await sessions.validate(signedIn.sessionToken);
    const info = await auth.sessionInfo(session!);

    expect(info.authenticated).toBe(true);
    expect(info.user?.displayName).toBe('The Octo');
    expect(info.github).toMatchObject({ login: 'octocat', needsReconnect: false });
  });

  it('marks needsReconnect when the authorization expired', async () => {
    const { db, auth, sessions } = setup();
    const signedIn = await auth.handleOAuthCallback('code-1');
    const connection = db.connections.get(signedIn.user.id)!;
    connection.tokenExpiresAt = new Date(Date.now() - 1000);

    const session = await sessions.validate(signedIn.sessionToken);
    const info = await auth.sessionInfo(session!);
    expect(info.github?.needsReconnect).toBe(true);
  });

  it('separates identity from authorization: sign-out kills the session, not the connection', async () => {
    const { db, auth, sessions } = setup();
    const signedIn = await auth.handleOAuthCallback('code-1');
    const session = (await sessions.validate(signedIn.sessionToken))!;

    await auth.signOut(session);

    expect(await sessions.validate(signedIn.sessionToken)).toBeNull();
    expect(db.connections.get(signedIn.user.id)).toBeDefined();
  });

  it('hands out the sealed GitHub token only for active connections', async () => {
    const { db, auth } = setup();
    const signedIn = await auth.handleOAuthCallback('code-1');

    await expect(auth.githubToken(signedIn.user.id)).resolves.toBe('gho_secret');

    await db.updateConnection(signedIn.user.id, { status: 'revoked' });
    await expect(auth.githubToken(signedIn.user.id)).rejects.toMatchObject({
      code: 'GITHUB_NOT_CONNECTED',
      details: { needsReconnect: true },
    });

    await db.deleteConnection(signedIn.user.id);
    await expect(auth.githubToken(signedIn.user.id)).rejects.toMatchObject({
      code: 'GITHUB_NOT_CONNECTED',
    });
  });

  it('dev sign-in creates a bare identity without a GitHub connection', async () => {
    const { db, auth, sessions } = setup();
    const signedIn = await auth.devSignIn('Dev User');

    expect(db.connections.size).toBe(0);
    const session = (await sessions.validate(signedIn.sessionToken))!;
    const info = await auth.sessionInfo(session);
    expect(info.github).toBeNull();
  });

  it('builds the OAuth authorize URL against the configured callback', () => {
    const { auth } = setup();
    const url = new URL(auth.buildAuthorizeUrl('state-x'));
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:4000/api/v1/auth/github/callback',
    );
    expect(url.searchParams.get('state')).toBe('state-x');
  });

  it('surfaces token-exchange failures as AppError', async () => {
    const { db, vault, sessions } = setup();
    const broken = makeFakeFetch([
      {
        method: 'POST',
        url: 'https://github.test/login/oauth/access_token',
        body: { error: 'bad_verification_code' },
      },
    ]);
    const auth = new AuthService(ENV, db, new GitHubClient(ENV, broken.fetch), vault, sessions);
    await expect(auth.handleOAuthCallback('bad')).rejects.toBeInstanceOf(AppError);
  });
});
