import { describe, expect, it } from 'vitest';

import type { Env } from '../config/env.js';
import { AuthService } from '../auth/auth.service.js';
import { SessionService } from '../auth/session.service.js';
import { GitHubClient } from '../github/github.client.js';
import { TokenVault } from '../github/token-vault.js';
import { FakeDatabase } from '../test-support/fake-database.js';
import type { FakeRoute } from '../test-support/fake-github.js';
import { makeFakeFetch } from '../test-support/fake-github.js';
import { ProjectsService } from './projects.service.js';

const ENV: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://test',
  WEB_ORIGIN: 'http://localhost:3000',
  API_PUBLIC_URL: 'http://localhost:4000',
  EZGIT_SESSION_SECRET: 'x'.repeat(48),
  EZGIT_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 4).toString('base64'),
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

function repoBody(
  name: string,
  permissions = { admin: true, push: true },
): Record<string, unknown> {
  return {
    id: 100 + name.length,
    name,
    full_name: `octocat/${name}`,
    html_url: `https://github.test/octocat/${name}`,
    private: false,
    permissions,
  };
}

async function setup(routes: FakeRoute[]) {
  const db = new FakeDatabase();
  const vault = new TokenVault(ENV.EZGIT_TOKEN_ENCRYPTION_KEY);
  const { fetch, calls } = makeFakeFetch(routes);
  const github = new GitHubClient(ENV, fetch);
  const sessions = new SessionService(db, 30);
  const auth = new AuthService(ENV, db, github, vault, sessions);
  const projects = new ProjectsService(ENV, db, github, auth);

  const user = await db.createUser({ displayName: 'Sam', avatarUrl: null });
  await db.createWorkspace(user.id);
  await db.upsertPreferences(user.id, {});
  await db.upsertConnection(user.id, {
    githubUserId: 42,
    githubLogin: 'octocat',
    installationId: null,
    status: 'active',
    encryptedAccessToken: vault.seal('gho_tok'),
    tokenExpiresAt: null,
  });
  return { db, projects, auth, calls, user };
}

const CREATE_ROUTE: FakeRoute = {
  method: 'POST',
  url: 'https://api.github.test/user/repos',
  body: repoBody('tutorial-1'),
};

describe('ProjectsService — creation & sequencing (requirements §4)', () => {
  it('creates tutorial-1 as a PUBLIC repo with initial files', async () => {
    const { projects, calls } = await setup([CREATE_ROUTE]);

    const result = await projects.create('user-1');

    expect(result.project.name).toBe('tutorial-1');
    expect(result.project.repoFullName).toBe('octocat/tutorial-1');
    expect(result.notice).toBeNull();
    const payload = JSON.parse(calls[0]!.body!) as Record<string, unknown>;
    expect(payload['private']).toBe(false);
    expect(payload['auto_init']).toBe(true);
  });

  it('allocates the next sequence number per creation', async () => {
    const { projects } = await setup([
      CREATE_ROUTE,
      { method: 'POST', url: 'https://api.github.test/user/repos', body: repoBody('tutorial-2') },
    ]);

    await projects.create('user-1');
    const second = await projects.create('user-1');
    expect(second.project.name).toBe('tutorial-2');
  });

  it('skips GitHub-side name collisions, reserves the number, surfaces a notice', async () => {
    let createCount = 0;
    const fetchImpl: typeof fetch = async (_input, init) => {
      const payload = JSON.parse(String(init?.body)) as { name: string };
      createCount += 1;
      if (payload.name === 'tutorial-1') {
        return new Response(
          JSON.stringify({ errors: [{ message: 'name already exists on this account' }] }),
          { status: 422, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify(repoBody(payload.name)), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      });
    };
    const db = new FakeDatabase();
    const vault = new TokenVault(ENV.EZGIT_TOKEN_ENCRYPTION_KEY);
    const github = new GitHubClient(ENV, fetchImpl);
    const auth = new AuthService(ENV, db, github, vault, new SessionService(db, 30));
    const projects = new ProjectsService(ENV, db, github, auth);
    const user = await db.createUser({ displayName: 'Sam', avatarUrl: null });
    await db.createWorkspace(user.id);
    await db.upsertConnection(user.id, {
      githubUserId: 42,
      githubLogin: 'octocat',
      installationId: null,
      status: 'active',
      encryptedAccessToken: vault.seal('gho_tok'),
      tokenExpiresAt: null,
    });

    const result = await projects.create(user.id);

    expect(result.project.name).toBe('tutorial-2');
    expect(result.notice).toBe('name_skipped');
    expect(createCount).toBe(2);
    // The collided name is tombstoned — never reused, never renumbered.
    const workspace = (await db.getWorkspaceByUserId(user.id))!;
    const tombstone = await db.findProjectByName(workspace.id, 'tutorial-1');
    expect(tombstone?.status).toBe('deleted');
    const next = await projects.create(user.id);
    expect(next.project.name).toBe('tutorial-3');
  });

  it('fails with GITHUB_NOT_CONNECTED when GitHub is not authorized', async () => {
    const db = new FakeDatabase();
    const github = new GitHubClient(ENV, makeFakeFetch([]).fetch);
    const auth = new AuthService(
      ENV,
      db,
      github,
      new TokenVault(ENV.EZGIT_TOKEN_ENCRYPTION_KEY),
      new SessionService(db, 30),
    );
    const projects = new ProjectsService(ENV, db, github, auth);
    const user = await db.createUser({ displayName: 'Sam', avatarUrl: null });

    await expect(projects.create(user.id)).rejects.toMatchObject({
      code: 'GITHUB_NOT_CONNECTED',
    });
  });
});

describe('ProjectsService — deletion (requirement §5)', () => {
  const DELETE_OK: FakeRoute[] = [
    { method: 'POST', url: 'https://api.github.test/user/repos', body: repoBody('tutorial-1') },
    {
      url: /https:\/\/api\.github\.test\/repos\/octocat\/tutorial-1$/,
      body: repoBody('tutorial-1'),
    },
    {
      method: 'DELETE',
      url: /https:\/\/api\.github\.test\/repos\/octocat\/tutorial-1$/,
      status: 204,
      body: {},
    },
  ];

  it('deletes the GitHub repo then soft-deletes the project (never renumbers)', async () => {
    const { db, projects, user, calls } = await setup(DELETE_OK);

    const created = await projects.create(user.id);
    await projects.activate(user.id, created.project.id);
    const result = await projects.delete(user.id, created.project.id);

    expect(result.projectId).toBe(created.project.id);
    const row = db.projects.get(created.project.id)!;
    expect(row.status).toBe('deleted'); // tombstone kept for sequence history
    expect(db.preferences.get(user.id)?.activeProjectId).toBeNull();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(true);

    // Sequence continues after the deleted number.
    const next = await projects.create(user.id);
    expect(next.project.name).toBe('tutorial-2');
  });

  it('never silently deletes without GitHub admin permission', async () => {
    const { db, projects, user, calls } = await setup([
      {
        method: 'POST',
        url: 'https://api.github.test/user/repos',
        body: repoBody('tutorial-1'),
      },
      {
        url: /https:\/\/api\.github\.test\/repos\/octocat\/tutorial-1$/,
        body: repoBody('tutorial-1', { admin: false, push: true }),
      },
    ]);

    const created = await projects.create(user.id);
    const error = await projects
      .delete(user.id, created.project.id)
      .then(() => null)
      .catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'GITHUB_PERMISSION_DENIED' });
    const details = (error as { details: Record<string, unknown> }).details;
    expect(details['fallback']).toBe('github_ui');
    expect(details['githubSettingsUrl']).toBe('https://github.test/octocat/tutorial-1/settings');
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false); // no delete attempted
    expect(db.projects.get(created.project.id)?.status).toBe('active'); // untouched
  });

  it('treats an already-deleted GitHub repo as a successful local delete', async () => {
    const { db, projects, user } = await setup([
      { method: 'POST', url: 'https://api.github.test/user/repos', body: repoBody('tutorial-1') },
      {
        url: /https:\/\/api\.github\.test\/repos\/octocat\/tutorial-1$/,
        status: 404,
        body: { message: 'Not Found' },
      },
    ]);

    const created = await projects.create(user.id);
    await expect(projects.delete(user.id, created.project.id)).resolves.toEqual({
      projectId: created.project.id,
    });
    expect(db.projects.get(created.project.id)?.status).toBe('deleted');
  });

  it('refuses to touch projects owned by another user', async () => {
    const { db, projects, user } = await setup([CREATE_ROUTE]);
    const created = await projects.create(user.id);
    const intruder = await db.createUser({ displayName: 'Mallory', avatarUrl: null });

    await expect(projects.delete(intruder.id, created.project.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(projects.activate(intruder.id, created.project.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});

describe('ProjectsService — listing, activation, status', () => {
  it('lists active projects with the active id from preferences', async () => {
    const { projects, user } = await setup([
      CREATE_ROUTE,
      { method: 'POST', url: 'https://api.github.test/user/repos', body: repoBody('tutorial-2') },
    ]);
    const first = await projects.create(user.id);
    await projects.create(user.id);
    await projects.activate(user.id, first.project.id);

    const listed = await projects.listForUser(user.id);
    expect(listed.projects.map((p) => p.name)).toEqual(['tutorial-1', 'tutorial-2']);
    expect(listed.activeProjectId).toBe(first.project.id);
  });

  it('reports live repository status and permissions', async () => {
    const { projects, user } = await setup([
      CREATE_ROUTE,
      {
        url: /https:\/\/api\.github\.test\/repos\/octocat\/tutorial-1$/,
        body: repoBody('tutorial-1', { admin: true, push: true }),
      },
    ]);
    const created = await projects.create(user.id);

    const status = await projects.repositoryStatus(user.id, created.project.id);
    expect(status).toMatchObject({
      repoExists: true,
      canDelete: true,
      canPush: true,
      repoFullName: 'octocat/tutorial-1',
    });
  });

  it('reports a missing repository after external deletion', async () => {
    const { projects, user } = await setup([
      CREATE_ROUTE,
      {
        url: /https:\/\/api\.github\.test\/repos\/octocat\/tutorial-1$/,
        status: 404,
        body: { message: 'Not Found' },
      },
    ]);
    const created = await projects.create(user.id);

    const status = await projects.repositoryStatus(user.id, created.project.id);
    expect(status.repoExists).toBe(false);
    expect(status.canDelete).toBe(false);
  });
});
