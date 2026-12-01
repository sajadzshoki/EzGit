/**
 * HTTP integration tests (docs/DEVELOPMENT-GUIDELINES.md §8): Nest app +
 * supertest with the database and GitHub API fully mocked — no network, no
 * real credentials.
 */
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { DATABASE } from './db/database.port.js';
import { GITHUB_CLIENT, GitHubClient } from './github/github.client.js';
import { TokenVault } from './github/token-vault.js';
import { FakeDatabase } from './test-support/fake-database.js';
import { makeFakeFetch, type FakeRoute } from './test-support/fake-github.js';

const WEB_ORIGIN = 'http://localhost:3000';

const GITHUB_ROUTES: FakeRoute[] = [
  {
    method: 'POST',
    url: 'https://github.test/login/oauth/access_token',
    body: { access_token: 'gho_secret', scope: '' },
  },
  {
    url: 'https://api.github.test/user',
    body: { id: 42, login: 'octocat', avatar_url: null, name: 'The Octo' },
  },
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
];

function setTestEnv(): void {
  process.env['NODE_ENV'] = 'test';
  process.env['DATABASE_URL'] = 'postgresql://test';
  process.env['EZGIT_SESSION_SECRET'] = 'x'.repeat(48);
  process.env['EZGIT_TOKEN_ENCRYPTION_KEY'] = Buffer.alloc(32, 5).toString('base64');
  process.env['GITHUB_APP_CLIENT_ID'] = 'client-id';
  process.env['GITHUB_APP_CLIENT_SECRET'] = 'client-secret';
  process.env['WEB_ORIGIN'] = WEB_ORIGIN;
  process.env['API_PUBLIC_URL'] = 'http://localhost:4000';
  process.env['EZGIT_ENABLE_DEV_LOGIN'] = 'true';
  process.env['GITHUB_API_URL'] = 'https://api.github.test';
  process.env['GITHUB_WEB_URL'] = 'https://github.test';
  process.env['GITHUB_OAUTH_AUTHORIZE_URL'] = 'https://github.test/login/oauth/authorize';
  process.env['GITHUB_OAUTH_TOKEN_URL'] = 'https://github.test/login/oauth/access_token';
}

function cookieFrom(response: request.Response, name: string): string | null {
  const cookies = response.headers['set-cookie'];
  const list = Array.isArray(cookies) ? cookies : typeof cookies === 'string' ? [cookies] : [];
  for (const cookie of list) {
    if (cookie.startsWith(`${name}=`)) {
      const value = cookie.split(';')[0]?.split('=')[1] ?? '';
      if (value.length === 0) return null;
      return cookie;
    }
  }
  return null;
}

describe('API integration', () => {
  let app: INestApplication;
  let fakeDb: FakeDatabase;
  const githubCalls: { method: string; url: string }[] = [];

  beforeAll(async () => {
    setTestEnv();
    // app.module loads env at import time — env must be set first, so import
    // dynamically here.
    const { AppModule: RootModule, env: appEnv } = await import('./app.module.js');
    fakeDb = new FakeDatabase();
    const { fetch } = makeFakeFetch(GITHUB_ROUTES);
    const wrappedFetch: typeof fetch = (input, init) => {
      githubCalls.push({
        method: init?.method ?? 'GET',
        url: String(input),
      });
      return fetch(input, init);
    };

    const moduleRef = await Test.createTestingModule({ imports: [RootModule] })
      .overrideProvider(DATABASE)
      .useValue(fakeDb)
      .overrideProvider(GITHUB_CLIENT)
      .useValue(new GitHubClient(appEnv, wrappedFetch))
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  it('GET /api/v1/health returns the standard envelope', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(response.body).toEqual({ data: { status: 'ok', service: 'ezgit-api' } });
  });

  it('GET /api/v1/auth/session is always 200 with authenticated:false when signed out', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/auth/session').expect(200);
    expect(response.body).toEqual({ data: { authenticated: false, user: null, github: null } });
  });

  it('rejects unauthenticated access to protected routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/projects').expect(401);
    await request(app.getHttpServer())
      .delete('/api/v1/github/connection')
      .set('Origin', WEB_ORIGIN)
      .expect(401);
  });

  it('rejects cross-origin state-changing requests (CSRF defense)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .set('Origin', 'https://evil.test')
      .send({ displayName: 'Sam' })
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .send({ displayName: 'Sam' })
      .expect(403);
  });

  it('dev-login issues an httpOnly session cookie and the session probe sees the user', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .set('Origin', WEB_ORIGIN)
      .send({ displayName: 'Dev Sam' })
      .expect(200);

    const cookie = cookieFrom(login, 'ezgit_session');
    expect(cookie).toContain('HttpOnly');

    const session = await request(app.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Cookie', cookie ?? '')
      .expect(200);
    expect(session.body.data.authenticated).toBe(true);
    expect(session.body.data.user.displayName).toBe('Dev Sam');
    expect(session.body.data.github).toBeNull();
  });

  it('logout invalidates the session', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .set('Origin', WEB_ORIGIN)
      .send({ displayName: 'Temp' })
      .expect(200);
    const cookie = cookieFrom(login, 'ezgit_session')!;

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', cookie)
      .expect(200);

    const session = await request(app.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Cookie', cookie)
      .expect(200);
    expect(session.body.data.authenticated).toBe(false);
  });

  it('runs the OAuth flow: start redirects to GitHub, callback opens a session', async () => {
    const start = await request(app.getHttpServer()).get('/api/v1/auth/github/start').expect(302);
    const location = start.headers['location'] ?? '';
    expect(location).toContain('https://github.test/login/oauth/authorize');
    const state = new URL(location).searchParams.get('state')!;
    const stateCookie = cookieFrom(start, 'ezgit_oauth_state')!;
    expect(stateCookie).toContain('HttpOnly');

    const callback = await request(app.getHttpServer())
      .get('/api/v1/auth/github/callback')
      .query({ code: 'code-1', state })
      .set('Cookie', stateCookie)
      .expect(302);
    expect(callback.headers['location']).toBe(`${WEB_ORIGIN}/?auth=connected`);
    const sessionCookie = cookieFrom(callback, 'ezgit_session')!;
    expect(sessionCookie).toContain('HttpOnly');

    const session = await request(app.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Cookie', sessionCookie)
      .expect(200);
    expect(session.body.data.github).toMatchObject({ login: 'octocat', needsReconnect: false });
  });

  it('rejects an OAuth callback with a forged state', async () => {
    const start = await request(app.getHttpServer()).get('/api/v1/auth/github/start').expect(302);
    const stateCookie = cookieFrom(start, 'ezgit_oauth_state')!;
    const state = stateCookie.split(';')[0]?.split('=')[1]?.split('.')[0] ?? '';

    const callback = await request(app.getHttpServer())
      .get('/api/v1/auth/github/callback')
      .query({ code: 'code-1', state: `${state}forged` })
      .set('Cookie', stateCookie)
      .expect(302);
    expect(callback.headers['location']).toBe(`${WEB_ORIGIN}/?auth_error=state`);
  });

  it('exercises project creation with mocked GitHub (enveloped response)', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .set('Origin', WEB_ORIGIN)
      .send({ displayName: 'Builder' })
      .expect(200);
    const cookie = cookieFrom(login, 'ezgit_session')!;

    // Connect GitHub for this identity (as the OAuth callback would).
    const vault = new TokenVault(process.env['EZGIT_TOKEN_ENCRYPTION_KEY'] ?? '');
    const user = [...fakeDb.users.values()].find((u) => u.displayName === 'Builder')!;
    await fakeDb.upsertConnection(user.id, {
      githubUserId: 42,
      githubLogin: 'octocat',
      installationId: null,
      status: 'active',
      encryptedAccessToken: vault.seal('gho_secret'),
      tokenExpiresAt: null,
    });

    const created = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', cookie)
      .expect(201);
    expect(created.body.data.project.name).toBe('tutorial-1');
    expect(created.body.data.notice).toBeNull();
    expect(githubCalls.some((c) => c.method === 'POST' && c.url.endsWith('/user/repos'))).toBe(
      true,
    );

    const listed = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Cookie', cookie)
      .expect(200);
    expect(listed.body.data.projects).toHaveLength(1);
  });

  it('maps AppError to a typed failure envelope', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .set('Origin', WEB_ORIGIN)
      .send({ displayName: 'NoGit' })
      .expect(200);
    const cookie = cookieFrom(login, 'ezgit_session')!;

    // No GitHub connection → GITHUB_NOT_CONNECTED (409).
    const response = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', cookie)
      .expect(409);
    expect(response.body.error.code).toBe('GITHUB_NOT_CONNECTED');
  });

  it('validates preference updates', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .set('Origin', WEB_ORIGIN)
      .send({ displayName: 'Prefs' })
      .expect(200);
    const cookie = cookieFrom(login, 'ezgit_session')!;

    const updated = await request(app.getHttpServer())
      .patch('/api/v1/users/me/preferences')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', cookie)
      .send({ preferredLocale: 'fa', themePreference: 'dark', sidebarCollapsed: true })
      .expect(200);
    expect(updated.body.data).toMatchObject({
      preferredLocale: 'fa',
      themePreference: 'dark',
      sidebarCollapsed: true,
    });

    const rejected = await request(app.getHttpServer())
      .patch('/api/v1/users/me/preferences')
      .set('Origin', WEB_ORIGIN)
      .set('Cookie', cookie)
      .send({ nope: 1 })
      .expect(400);
    expect(rejected.body.error.code).toBe('VALIDATION_FAILED');
  });
});
