/**
 * Internal worker API tests (auth, sessions, commands, files, reset).
 */
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { WorkerEnv } from './env.js';
import { LocalProcessSandbox } from './local-sandbox.js';
import type { Sandbox, SandboxFactory, SandboxSpec } from './sandbox.port.js';
import { createWorkerApp } from './server.js';
import { SessionManager } from './session-manager.js';
import { createFixtureRemote, type FixtureRemote } from './test-support/fixture-remote.js';

const ENV = {
  NODE_ENV: 'test',
  EZGIT_WORKER_PORT: 4100,
  EZGIT_WORKER_TOKEN: 'test-service-token-0123456789',
  EZGIT_SANDBOX_IMAGE: 'ezgit-executor:test',
  EZGIT_SANDBOX_CPU: 0.5,
  EZGIT_SANDBOX_MEMORY_MB: 256,
  EZGIT_SANDBOX_PIDS: 64,
  EZGIT_SANDBOX_NETWORK_MODE: 'bridge',
  EZGIT_COMMAND_TIMEOUT_MS: 30_000,
  EZGIT_SESSION_IDLE_TIMEOUT_MS: 60_000,
  EZGIT_SESSION_MAX_DURATION_MS: 300_000,
  EZGIT_MAX_SESSIONS_PER_USER: 3,
  EZGIT_MAX_SESSIONS_TOTAL: 10,
  EZGIT_GITHUB_API_HOSTS: 'github.com',
} as WorkerEnv;

const factory: SandboxFactory = {
  create: (spec: SandboxSpec): Sandbox => new LocalProcessSandbox(spec.id),
};

describe('worker internal API', () => {
  let remote: FixtureRemote;
  let manager: SessionManager;
  let app: ReturnType<typeof createWorkerApp>;

  beforeEach(async () => {
    remote = await createFixtureRemote();
    manager = new SessionManager(factory);
    app = createWorkerApp(manager, ENV);
  });

  afterEach(async () => {
    await manager.shutdown();
    await remote.cleanup();
  });

  const authGet = (path: string) =>
    request(app).get(path).set('authorization', `Bearer ${ENV.EZGIT_WORKER_TOKEN}`);
  const authPost = (path: string) =>
    request(app).post(path).set('authorization', `Bearer ${ENV.EZGIT_WORKER_TOKEN}`);
  const authDelete = (path: string) =>
    request(app).delete(path).set('authorization', `Bearer ${ENV.EZGIT_WORKER_TOKEN}`);

  async function createSession(): Promise<string> {
    const response = await authPost('/internal/sessions')
      .send({
        userId: 'user-1',
        projectId: 'proj-1',
        repoFullName: 'ezgit/tutorial-1',
        repoUrl: remote.url,
      })
      .expect(201);
    return response.body.data.id as string;
  }

  it('rejects requests without the service token', async () => {
    await request(app).get('/internal/health').expect(401);
    await request(app).post('/internal/sessions').send({}).expect(401);
  });

  it('serves health with the token', async () => {
    const response = await authGet('/internal/health').expect(200);
    expect(response.body.data.status).toBe('ok');
  });

  it('creates sessions and lists sandbox files', async () => {
    const sessionId = await createSession();
    const files = await authGet(`/internal/sessions/${sessionId}/files`)
      .query({ userId: 'user-1' })
      .expect(200);
    expect(files.body.data.nodes.map((n: { name: string }) => n.name)).toContain('README.md');

    const preview = await authGet(`/internal/sessions/${sessionId}/file`)
      .query({ userId: 'user-1', path: 'README.md' })
      .expect(200);
    expect(preview.body.data.content).toContain('Tutorial 1');
  });

  it('runs policy-checked commands', async () => {
    const sessionId = await createSession();
    const ok = await authPost(`/internal/sessions/${sessionId}/commands`)
      .send({ userId: 'user-1', args: ['status'] })
      .expect(200);
    expect(ok.body.data.exitCode).toBe(0);

    const denied = await authPost(`/internal/sessions/${sessionId}/commands`)
      .send({ userId: 'user-1', args: ['reset', '--hard'] })
      .expect(403);
    expect(denied.body.error.code).toBe('COMMAND_NOT_ALLOWED');
  });

  it('validates ownership across all session routes', async () => {
    const sessionId = await createSession();
    await authPost(`/internal/sessions/${sessionId}/commands`)
      .send({ userId: 'intruder', args: ['status'] })
      .expect(404);
    await authGet(`/internal/sessions/${sessionId}/files`)
      .query({ userId: 'intruder' })
      .expect(404);
  });

  it('resets and destroys sessions', async () => {
    const sessionId = await createSession();
    const reset = await authPost(`/internal/sessions/${sessionId}/reset`)
      .send({ userId: 'user-1', mode: 'workspace' })
      .expect(200);
    expect(reset.body.data.status).toBe('ready');

    await authPost(`/internal/sessions/${sessionId}/reset`)
      .send({ userId: 'user-1', mode: 'repository' })
      .expect(400); // missing confirmation

    await authDelete(`/internal/sessions/${sessionId}`).expect(200);
    await authGet(`/internal/sessions/${sessionId}`).query({ userId: 'user-1' }).expect(404);
  });

  it('blocks path traversal on file routes', async () => {
    const sessionId = await createSession();
    await authGet(`/internal/sessions/${sessionId}/file`)
      .query({ userId: 'user-1', path: '../../../etc/passwd' })
      .expect(500);
    await authGet(`/internal/sessions/${sessionId}/file`)
      .query({ userId: 'user-1', path: '.git/config' })
      .expect(500);
  });
});
