/**
 * End-to-end journey tests at the API level (task §2, §10) with the real
 * module graph (FakeDatabase + fake GitHub + stubbed execution), covering:
 *
 * - Journey 1: onboarding (dev-login → level → project create).
 * - Journey 2: learning (progress → steps → exercise validation against
 *   repository state → persisted progress).
 * - Journey 3: repository management (tutorial-2 sequencing, soft delete,
 *   sequence numbers never reused).
 * - Multi-user isolation (task §3, §10): one user can never see or mutate
 *   another user's projects, execution sessions, or learning progress.
 */
import cookieParser from 'cookie-parser';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { ExecutionResult, FileNode, FilePreview, SessionInfo } from '@ezgit/git-core';

import { TokenVault } from './github/token-vault.js';
import { DATABASE } from './db/database.port.js';
import { EXECUTION_SERVICE, type ExecutionPort } from './execution/execution.service.js';
import { GITHUB_CLIENT, GitHubClient } from './github/github.client.js';
import { FakeDatabase } from './test-support/fake-database.js';
import { makeFakeFetch, type FakeRoute } from './test-support/fake-github.js';

process.env['NODE_ENV'] = 'test';
process.env['DATABASE_URL'] = 'postgresql://test';
process.env['EZGIT_SESSION_SECRET'] = 'test-secret-0123456789abcdef-0123456789abcdef';
process.env['EZGIT_TOKEN_ENCRYPTION_KEY'] = Buffer.alloc(32, 7).toString('base64');
process.env['GITHUB_APP_CLIENT_ID'] = 'test-client';
process.env['GITHUB_APP_CLIENT_SECRET'] = 'test-secret';
process.env['EZGIT_ENABLE_DEV_LOGIN'] = 'true';
process.env['GITHUB_API_URL'] = 'https://api.github.test';
process.env['GITHUB_WEB_URL'] = 'https://github.test';
process.env['GITHUB_OAUTH_AUTHORIZE_URL'] = 'https://github.test/login/oauth/authorize';
process.env['GITHUB_OAUTH_TOKEN_URL'] = 'https://github.test/login/oauth/access_token';

const GITHUB_ROUTES: FakeRoute[] = [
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
  {
    url: /^https:\/\/api\.github\.test\/repos\/octocat\/tutorial-\d+$/,
    body: {
      id: 2,
      name: 'tutorial',
      full_name: 'octocat/tutorial',
      html_url: 'https://github.test/octocat/tutorial',
      private: false,
      permissions: { admin: true, push: true },
    },
  },
  {
    method: 'DELETE',
    url: /^https:\/\/api\.github\.test\/repos\/octocat\/tutorial-\d+$/,
    status: 204,
  },
];

function cookieValue(header: string[] | string | undefined, name: string): string {
  const raw = Array.isArray(header) ? header.join(';') : (header ?? '');
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return '';
}

/** Stub execution port enforcing ownership + scripted repository state. */
class FakeExecution implements ExecutionPort {
  readonly calls: { userId: string; projectId: string; args: string[] }[] = [];
  constructor(
    private readonly ownerByProject: () => Map<string, string>,
    private readonly outputs: Record<string, string>,
  ) {}

  #check(userId: string, projectId: string): void {
    const owner = this.ownerByProject().get(projectId);
    if (owner === undefined || owner !== userId) {
      throw Object.assign(new Error('Project not found'), { code: 'NOT_FOUND' });
    }
  }

  async ensureSession(userId: string, projectId: string): Promise<SessionInfo> {
    this.#check(userId, projectId);
    return {
      id: `sess-${projectId}`,
      projectId,
      status: 'ready',
      limits: {
        cpuLimit: 1,
        memoryLimitMb: 512,
        pidsLimit: 64,
        diskLimitMb: 512,
        idleTimeoutMs: 900_000,
        maxSessionDurationMs: 3_600_000,
        maxConcurrentCommands: 1,
      },
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    };
  }

  async runCommand(userId: string, projectId: string, args: string[]): Promise<ExecutionResult> {
    this.#check(userId, projectId);
    this.calls.push({ userId, projectId, args });
    return {
      commandId: 'cmd',
      exitCode: 0,
      durationMs: 1,
      output: { stdout: this.outputs[args.join(' ')] ?? '', stderr: '' },
    };
  }

  async reset(): Promise<SessionInfo> {
    throw new Error('unused');
  }
  async listFiles(): Promise<FileNode[]> {
    return [];
  }
  async readFile(_u: string, _p: string, path: string): Promise<FilePreview> {
    return { path, content: 'hello EZgit\n', truncated: false };
  }
  async openEvents(): Promise<() => void> {
    return () => undefined;
  }
  async destroy(): Promise<void> {
    /* noop */
  }
}

const LOG_OUTPUT = 'abc123\x1fAda\x1fa@b.c\x1fAdd EZgit notes\x1e';

describe('E2E journeys (API level)', () => {
  let app: INestApplication;
  let fakeDb: FakeDatabase;
  /** One learner walks J1 → J2 → J3 with a single signed-in identity. */
  let adaCookie: string;

  /** projectId → owning userId (populated as projects are created). */
  const owners = new Map<string, string>();

  beforeAll(async () => {
    const { AppModule, env: appEnv } = await import('./app.module.js');
    fakeDb = new FakeDatabase();
    const { fetch } = makeFakeFetch(GITHUB_ROUTES);
    const execution = new FakeExecution(
      () => {
        // Derive owners from the database on demand (ids are minted by fakes).
        for (const project of fakeDb.projects.values()) {
          const workspace = fakeDb.workspaces.get(project.workspaceId);
          if (workspace !== undefined) owners.set(project.id, workspace.userId);
        }
        return owners;
      },
      {
        'log --pretty=format:%H%x1f%an%x1f%ae%x1f%s%x1e -n 50': LOG_OUTPUT,
      },
    );

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DATABASE)
      .useValue(fakeDb)
      .overrideProvider(GITHUB_CLIENT)
      .useValue(new GitHubClient(appEnv, fetch))
      .overrideProvider(EXECUTION_SERVICE)
      .useValue(execution)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  async function signIn(displayName: string, connectGithub = true): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/dev-login')
      .set('Origin', 'http://localhost:3000')
      .send({ displayName })
      .expect(200);
    const cookie = cookieValue(response.headers['set-cookie'], 'ezgit_session');
    if (connectGithub) {
      // As the OAuth callback would: attach a sealed GitHub connection.
      const vault = new TokenVault(process.env['EZGIT_TOKEN_ENCRYPTION_KEY'] ?? '');
      const user = [...fakeDb.users.values()].find((u) => u.displayName === displayName)!;
      await fakeDb.upsertConnection(user.id, {
        githubUserId: 42,
        githubLogin: displayName.toLowerCase(),
        installationId: null,
        status: 'active',
        encryptedAccessToken: vault.seal('gho_secret'),
        tokenExpiresAt: null,
      });
    }
    return cookie;
  }

  it('Journey 1: onboarding — sign in, select level, create tutorial-1', async () => {
    const cookie = await signIn('Ada');
    adaCookie = cookie;

    const profile = await request(app.getHttpServer())
      .post('/api/v1/learning/profile')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${cookie}`)
      .send({ level: 'beginner' })
      .expect(200);
    expect(profile.body.data.level).toBe('beginner');

    const summary = await request(app.getHttpServer())
      .get('/api/v1/learning/profile')
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(200);
    expect(summary.body.data.profile.level).toBe('beginner');

    const created = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(201);
    expect(created.body.data.project.name).toBe('tutorial-1');
  });

  it('Journey 2: learning — steps persist and exercises validate against repository state', async () => {
    const cookie = adaCookie;
    const projects = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(200);
    const projectId = projects.body.data.projects[0].id as string;

    const step = await request(app.getHttpServer())
      .post('/api/v1/learning/lessons/git-commit/steps/s1')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${cookie}`)
      .send({ projectId })
      .expect(200);
    expect(step.body.data.completedStepIds).toContain('s1');

    // The scripted repository state contains "Add EZgit notes", so the
    // commit-exists("EZgit") check passes on real-state semantics.
    const validation = await request(app.getHttpServer())
      .post('/api/v1/learning/lessons/git-commit/exercises/ex1/validate')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${cookie}`)
      .send({ projectId })
      .expect(200);
    expect(validation.body.data.passed).toBe(true);

    const summary = await request(app.getHttpServer())
      .get('/api/v1/learning/profile')
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(200);
    expect(summary.body.data.completedExerciseIds).toContain('ex1');
    expect(summary.body.data.completedLessonIds).toContain('git-commit');
    expect(summary.body.data.lastActivityAt).not.toBeNull();
  });

  it('Journey 3: repository management — sequenced names, soft delete, no reuse', async () => {
    const cookie = adaCookie;

    const second = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(201);
    expect(second.body.data.project.name).toBe('tutorial-2');
    const id = second.body.data.project.id as string;

    await request(app.getHttpServer())
      .delete(`/api/v1/projects/${id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/projects/${id}`)
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(404);

    // Sequence numbers are never reused after deletion (DATABASE.md §4).
    const third = await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${cookie}`)
      .expect(201);
    expect(third.body.data.project.name).toBe('tutorial-3');
  });

  it("multi-user isolation: user B cannot read or mutate user A's resources (IDOR)", async () => {
    const ada = adaCookie;
    const bob = await signIn('Bob');

    const adaProjects = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Cookie', `ezgit_session=${ada}`)
      .expect(200);
    const adaProjectId = adaProjects.body.data.projects[0].id as string;

    const bobProjects = await request(app.getHttpServer())
      .get('/api/v1/projects')
      .set('Cookie', `ezgit_session=${bob}`)
      .expect(200);
    expect(bobProjects.body.data.projects).toHaveLength(0);

    await request(app.getHttpServer())
      .get(`/api/v1/projects/${adaProjectId}`)
      .set('Cookie', `ezgit_session=${bob}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/projects/${adaProjectId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${bob}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/projects/${adaProjectId}/execution/commands`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${bob}`)
      .send({ args: ['status'] })
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/v1/learning/lessons/git-commit/steps/s1')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', `ezgit_session=${bob}`)
      .send({ projectId: adaProjectId })
      .expect(404);

    const bobSummary = await request(app.getHttpServer())
      .get('/api/v1/learning/profile')
      .set('Cookie', `ezgit_session=${bob}`)
      .expect(200);
    expect(bobSummary.body.data.completedLessonIds).toHaveLength(0);
    expect(bobSummary.body.data.completedExerciseIds).toHaveLength(0);
  });

  it('unauthenticated requests cannot reach learning or execution routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/learning/profile').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/projects')
      .set('Origin', 'http://localhost:3000')
      .expect(401);
  });
});
