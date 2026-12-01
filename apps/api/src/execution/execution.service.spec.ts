/**
 * ExecutionService tests — session registry, ownership enforcement, and
 * just-in-time credential brokering (docs/SECURITY.md §2/§3).
 */
import { describe, expect, it } from 'vitest';

import type { SessionEvent, SessionInfo } from '@ezgit/git-core';

import { FakeDatabase } from '../test-support/fake-database.js';
import { TokenVault } from '../github/token-vault.js';
import { ExecutionError, ExecutionService } from './execution.service.js';
import type { CreateWorkerSessionInput, WorkerClient } from './worker.client.js';

const VAULT_KEY = Buffer.alloc(32, 9).toString('base64');

function fakeWorker() {
  const created: CreateWorkerSessionInput[] = [];
  const calls: Array<{ method: string; args: unknown[] }> = [];
  let counter = 0;
  const client: WorkerClient = {
    async createSession(input) {
      created.push(input);
      counter += 1;
      return {
        id: `session-${counter}`,
        projectId: input.projectId,
        status: 'ready',
        limits: {
          cpuLimit: 0.5,
          memoryLimitMb: 512,
          pidsLimit: 64,
          diskLimitMb: 1024,
          idleTimeoutMs: 1000,
          maxSessionDurationMs: 2000,
          maxConcurrentCommands: 2,
        },
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 2000).toISOString(),
      } satisfies SessionInfo;
    },
    async getSession(sessionId, userId) {
      calls.push({ method: 'getSession', args: [sessionId, userId] });
      return {
        id: sessionId,
        projectId: 'proj-1',
        status: 'ready',
        limits: {
          cpuLimit: 0.5,
          memoryLimitMb: 512,
          pidsLimit: 64,
          diskLimitMb: 1024,
          idleTimeoutMs: 1000,
          maxSessionDurationMs: 2000,
          maxConcurrentCommands: 2,
        },
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 2000).toISOString(),
      };
    },
    async runCommand(sessionId, userId, args) {
      calls.push({ method: 'runCommand', args: [sessionId, userId, args] });
      return { commandId: 'cmd-1', exitCode: 0, durationMs: 5 };
    },
    async reset(sessionId, userId, mode, confirm) {
      calls.push({ method: 'reset', args: [sessionId, userId, mode, confirm] });
      return this.getSession(sessionId, userId);
    },
    async listFiles() {
      return [];
    },
    async readFile(_sessionId, _userId, path) {
      return { path, content: '', truncated: false };
    },
    async destroy(sessionId) {
      calls.push({ method: 'destroy', args: [sessionId] });
    },
    async openEvents(sessionId, userId, onEvent: (event: SessionEvent) => void) {
      calls.push({ method: 'openEvents', args: [sessionId, userId] });
      onEvent({ type: 'ready', sessionId, replay: true });
      return () => undefined;
    },
  };
  return { client, created, calls };
}

describe('ExecutionService', () => {
  async function setup() {
    const database = new FakeDatabase();
    const vault = new TokenVault(VAULT_KEY);
    const { client, created, calls } = fakeWorker();
    const service = new ExecutionService(database, vault, client);
    const user = await database.createUser({ displayName: 'Ada', avatarUrl: null });
    const workspace = await database.createWorkspace(user.id);
    const project = await database.createProject({
      workspaceId: workspace.id,
      name: 'Tutorial 1',
      repoFullName: 'ada/tutorial-1',
      repoUrl: 'https://github.com/ada/tutorial-1.git',
      sequenceNo: 1,
    });
    return { database, vault, service, user, project, created, calls };
  }

  it('creates sessions with the project repo and no credential by default', async () => {
    const { service, user, project, created } = await setup();
    const info = await service.ensureSession(user.id, project.id);
    expect(info.status).toBe('ready');
    expect(created[0]).toMatchObject({
      userId: user.id,
      projectId: project.id,
      repoFullName: 'ada/tutorial-1',
      repoUrl: 'https://github.com/ada/tutorial-1.git',
      gitCredential: null,
    });
  });

  it('decrypts the GitHub credential just-in-time and never stores it', async () => {
    const { database, vault, service, user, project, created } = await setup();
    await database.upsertConnection(user.id, {
      githubUserId: 101,
      githubLogin: 'ada',
      installationId: null,
      status: 'active',
      encryptedAccessToken: vault.seal('gho_secret_token'),
      tokenExpiresAt: null,
    });

    await service.ensureSession(user.id, project.id);
    // The plaintext exists only inside the createSession call (worker keeps it
    // in memory, injects it ephemerally, and wipes it on destroy).
    expect(created[0]?.gitCredential).toBe('gho_secret_token');
    // The DB still stores only the sealed form (roundtrips via the vault).
    const connection = await database.getConnectionByUserId(user.id);
    expect(connection?.encryptedAccessToken).not.toContain('gho_secret_token');
    expect(vault.open(connection!.encryptedAccessToken!)).toBe('gho_secret_token');
  });

  it('refuses to open sessions on projects the user does not own', async () => {
    const { database, service, project } = await setup();
    const intruder = await database.createUser({ displayName: 'Mallory', avatarUrl: null });
    await expect(service.ensureSession(intruder.id, project.id)).rejects.toMatchObject({
      code: 'EXECUTION_SESSION_NOT_FOUND',
    });
  });

  it('enforces registry ownership on every operation', async () => {
    const { service, user, project } = await setup();
    await service.ensureSession(user.id, project.id);
    const intruder = 'user-intruder';
    for (const call of [
      () => service.runCommand(intruder, project.id, ['status']),
      () => service.listFiles(intruder, project.id, ''),
      () => service.readFile(intruder, project.id, 'README.md'),
      () => service.reset(intruder, project.id, 'workspace', false),
    ]) {
      await expect(call()).rejects.toBeInstanceOf(ExecutionError);
      await expect(call()).rejects.toMatchObject({ code: 'EXECUTION_SESSION_NOT_FOUND' });
    }
  });

  it('maps worker errors to typed execution errors', async () => {
    const { database, vault, user, project } = await setup();
    const worker = fakeWorker();
    const denying: WorkerClient = {
      ...worker.client,
      async runCommand() {
        const error = new Error('denied') as Error & { code: string };
        error.code = 'COMMAND_NOT_ALLOWED';
        throw error;
      },
    };
    const service = new ExecutionService(database, vault, denying);
    await service.ensureSession(user.id, project.id);
    expect(worker.created.length).toBe(1);
    await expect(service.runCommand(user.id, project.id, ['clean'])).rejects.toMatchObject({
      code: 'COMMAND_NOT_ALLOWED',
    });
  });

  it('relays events from the worker stream', async () => {
    const { service, user, project } = await setup();
    const events: SessionEvent[] = [];
    await service.openEvents(user.id, project.id, (event) => events.push(event));
    expect(events[0]).toMatchObject({ type: 'ready', replay: true });
  });

  it('destroys sessions and clears the registry', async () => {
    const { service, user, project, calls } = await setup();
    await service.ensureSession(user.id, project.id);
    await service.destroy(user.id, project.id);
    expect(calls.some((c) => c.method === 'destroy')).toBe(true);
    await expect(service.runCommand(user.id, project.id, ['status'])).rejects.toMatchObject({
      code: 'EXECUTION_SESSION_NOT_FOUND',
    });
  });
});
