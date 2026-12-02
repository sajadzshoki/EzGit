/**
 * SessionManager lifecycle tests with REAL git in sandboxed temp dirs
 * (LocalProcessSandbox — test fixture; production uses DockerSandbox).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { SessionEvent } from '@ezgit/git-core';

import { LocalProcessSandbox } from './local-sandbox.js';
import type { Sandbox, SandboxFactory, SandboxSpec } from './sandbox.port.js';
import { SessionManager, SessionPolicyError } from './session-manager.js';
import { createFixtureRemote, type FixtureRemote } from './test-support/fixture-remote.js';

const factory: SandboxFactory = {
  create: (spec: SandboxSpec): Sandbox => new LocalProcessSandbox(spec.id),
};

describe('SessionManager', () => {
  let remote: FixtureRemote;
  let manager: SessionManager;

  beforeEach(async () => {
    remote = await createFixtureRemote();
    manager = new SessionManager(factory, { maxSessionsPerUser: 2, maxSessionsTotal: 4 });
  });

  afterEach(async () => {
    await manager.shutdown();
    await remote.cleanup();
  });

  async function create(userId = 'user-1', projectId = 'proj-1') {
    return manager.createSession({
      userId,
      projectId,
      repoFullName: 'ezgit/tutorial-1',
      repoUrl: remote.url,
      gitCredential: null,
    });
  }

  it('provisions a session by cloning the repository', async () => {
    const info = await create();
    expect(info.status).toBe('ready');
    const files = await manager.listFiles(info.id, 'user-1', '');
    expect(files.map((f) => f.name)).toContain('README.md');
  });

  it('reuses the live session for the same user+project', async () => {
    const first = await create();
    const second = await create();
    expect(second.id).toBe(first.id);
  });

  it('streams output and exit events for allowed commands', async () => {
    const info = await create();
    const events: SessionEvent[] = [];
    manager.attach(info.id, 'user-1', (event) => events.push(event));

    const result = await manager.runCommand(info.id, 'user-1', {
      binary: 'git',
      args: ['log', '--oneline'],
    });

    expect(result.exitCode).toBe(0);
    expect(events.some((e) => e.type === 'output')).toBe(true);
    expect(events.some((e) => e.type === 'exit' && e.exitCode === 0)).toBe(true);
    expect(events.some((e) => e.type === 'status' && e.status === 'busy')).toBe(true);
    expect(events.some((e) => e.type === 'status' && e.status === 'ready')).toBe(true);
  });

  it('rejects dangerous commands server-side with a typed error event', async () => {
    const info = await create();
    const events: SessionEvent[] = [];
    manager.attach(info.id, 'user-1', (event) => events.push(event));

    await expect(
      manager.runCommand(info.id, 'user-1', { binary: 'git', args: ['clean', '-fdx'] }),
    ).rejects.toMatchObject({ code: 'COMMAND_NOT_ALLOWED' });

    const error = events.find((e) => e.type === 'error');
    expect(error).toMatchObject({ type: 'error', code: 'COMMAND_NOT_ALLOWED' });
  });

  it('validates session ownership', async () => {
    const info = await create();
    await expect(
      manager.runCommand(info.id, 'user-2', { binary: 'git', args: ['status'] }),
    ).rejects.toMatchObject({ code: 'EXECUTION_SESSION_NOT_FOUND' });
    expect(() => manager.attach(info.id, 'user-2', () => undefined)).toThrow(SessionPolicyError);
    await expect(manager.listFiles(info.id, 'user-2', '')).rejects.toMatchObject({
      code: 'EXECUTION_SESSION_NOT_FOUND',
    });
  });

  it('replays buffered output to reattaching listeners', async () => {
    const info = await create();
    await manager.runCommand(info.id, 'user-1', {
      binary: 'git',
      args: ['log', '--oneline'],
    });

    const events: SessionEvent[] = [];
    manager.attach(info.id, 'user-1', (event) => events.push(event));
    const ready = events.find((e) => e.type === 'ready');
    expect(ready).toMatchObject({ replay: true });
    const replay = events.find((e) => e.type === 'output');
    expect(replay).toBeDefined();
  });

  it('enforces per-user session quotas', async () => {
    await create('user-1', 'proj-1');
    await create('user-1', 'proj-2');
    await expect(create('user-1', 'proj-3')).rejects.toMatchObject({
      code: 'EXECUTION_SESSION_LIMIT',
    });
  });

  it('resets the workspace to a clean snapshot (default mode)', async () => {
    const info = await create();
    // Dirty the workspace with a new commit.
    await manager.runCommand(info.id, 'user-1', { binary: 'git', args: ['add', '.'] });
    await manager.runCommand(info.id, 'user-1', {
      binary: 'git',
      args: ['commit', '-m', 'local drift'],
    });

    await manager.resetSession(info.id, 'user-1', 'workspace');

    const log = { output: '' };
    manager.attach(info.id, 'user-1', (event) => {
      if (event.type === 'output') log.output += event.data;
    });
    await manager.runCommand(info.id, 'user-1', { binary: 'git', args: ['log', '--oneline'] });
    expect(log.output).not.toContain('local drift');
  });

  it('requires explicit confirmation for remote reset and can force-reset with it', async () => {
    const info = await create();

    await expect(manager.resetSession(info.id, 'user-1', 'repository')).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });

    const reset = await manager.resetSession(info.id, 'user-1', 'repository', true);
    expect(reset.status).toBe('ready');
  });

  it('recreates the sandbox for container-mode reset', async () => {
    const info = await create();
    await manager.resetSession(info.id, 'user-1', 'container');
    const files = await manager.listFiles(info.id, 'user-1', '');
    expect(files.map((f) => f.name)).toContain('README.md');
  });

  it('destroys sessions and reaps sandboxes', async () => {
    const info = await create();
    await manager.destroySession(info.id);
    await expect(manager.listFiles(info.id, 'user-1', '')).rejects.toMatchObject({
      code: 'EXECUTION_SESSION_NOT_FOUND',
    });
  });

  it('shutdown reaps every sandbox', async () => {
    const info = await create();
    await manager.shutdown();
    await expect(manager.listFiles(info.id, 'user-1', '')).rejects.toMatchObject({
      code: 'EXECUTION_SESSION_NOT_FOUND',
    });
  });
});

describe('preview secret blocklist (SECURITY.md §8)', () => {
  it('blocks env files, keys and credential stores', () => {
    const blocked = [
      '.env',
      '.env.local',
      'config/.env.production',
      'server.pem',
      'ca.key',
      'bundle.p12',
      'id_rsa',
      'id_ed25519.pub',
      '.npmrc',
      'credentials',
    ];
    for (const path of blocked) {
      expect(SessionManager.isBlockedPreviewPath(path)).toBe(true);
    }
  });

  it('allows ordinary project files', () => {
    const allowed = ['README.md', 'src/index.ts', '.gitignore', 'notes.txt', 'envy.js'];
    for (const path of allowed) {
      expect(SessionManager.isBlockedPreviewPath(path)).toBe(false);
    }
  });
});
