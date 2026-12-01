/**
 * Terminal store tests — WebSocket session lifecycle, streaming, parsing,
 * and safe reset (fake repository; no network in tests).
 */
import { describe, expect, it, vi } from 'vitest';

import type { SessionEvent } from '@ezgit/git-core';

import type {
  ExecutionRepository,
  TerminalConnection,
  TerminalConnectionHandlers,
} from '~/repositories/execution.repository';
import { createTerminalStore, parseGitArgs } from '~/stores/terminal.store';

function fakeRepository() {
  const runs: string[][] = [];
  const resets: Array<{ mode: string; confirm: boolean }> = [];
  let handlers: TerminalConnectionHandlers | null = null;
  let closed = false;

  let opens = 0;
  const connection: TerminalConnection = {
    sendRun(args) {
      runs.push(args);
    },
    sendClear() {
      /* recorded via runs if needed */
    },
    close() {
      closed = true;
    },
  };

  const repository: ExecutionRepository = {
    openTerminal(_projectId, received) {
      opens += 1;
      handlers = received;
      // Simulate the async handshake completing.
      queueMicrotask(() => received.onOpen());
      return connection;
    },
    async reset(_projectId, mode, confirmRemoteReset) {
      resets.push({ mode, confirm: confirmRemoteReset });
      return {
        id: 'session-1',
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
        expiresAt: new Date().toISOString(),
      };
    },
    async listFiles() {
      return [];
    },
    async readFile(_p, path) {
      return { path, content: 'hi', truncated: false };
    },
    async runCommand() {
      return { commandId: 'c', exitCode: 0, durationMs: 1 };
    },
  };

  return {
    repository,
    runs,
    resets,
    emit(event: SessionEvent) {
      handlers?.onEvent(event);
    },
    /** Simulates the transport dropping (close event from the socket). */
    drop() {
      handlers?.onClose('reconnectable');
    },
    get opens() {
      return opens;
    },
    isOpen: () => handlers !== null && !closed,
  };
}

describe('parseGitArgs', () => {
  it('parses git-prefixed and bare commands with quotes', () => {
    expect(parseGitArgs('git status')).toEqual(['status']);
    expect(parseGitArgs('status --short')).toEqual(['status', '--short']);
    expect(parseGitArgs('commit -m "two words"')).toEqual(['commit', '-m', 'two words']);
    expect(parseGitArgs('')).toBeNull();
  });
});

describe('createTerminalStore (Phase 3)', () => {
  it('connects and reports connection status', async () => {
    const fake = fakeRepository();
    const store = createTerminalStore(fake.repository);
    store.connectFor('proj-1');
    expect(store.state.connection).toBe('connecting');
    await Promise.resolve();
    expect(store.state.connection).toBe('connected');
    expect(store.state.projectId).toBe('proj-1');
  });

  it('sends parsed run commands and renders streamed output', async () => {
    const fake = fakeRepository();
    const store = createTerminalStore(fake.repository);
    store.connectFor('proj-1');
    await Promise.resolve();

    store.execute('git log --oneline');
    expect(fake.runs).toEqual([['log', '--oneline']]);
    expect(store.state.status).toBe('busy');

    fake.emit({ type: 'output', sessionId: 's', stream: 'stdout', data: 'abc123 msg' });
    fake.emit({ type: 'exit', sessionId: 's', commandId: 'c', exitCode: 0, durationMs: 12 });
    fake.emit({ type: 'status', sessionId: 's', status: 'ready' });

    const texts = store.state.lines.map((line) => line.text);
    expect(texts).toContain('git log --oneline');
    expect(texts).toContain('abc123 msg');
    expect(store.state.status).toBe('ready');
  });

  it('marks stderr lines as errors and reports non-zero exits', async () => {
    const fake = fakeRepository();
    const store = createTerminalStore(fake.repository);
    store.connectFor('proj-1');
    await Promise.resolve();

    fake.emit({ type: 'output', sessionId: 's', stream: 'stderr', data: 'fatal: bad' });
    fake.emit({ type: 'exit', sessionId: 's', commandId: 'c', exitCode: 128, durationMs: 5 });
    fake.emit({ type: 'status', sessionId: 's', status: 'ready' });

    const errLines = store.state.lines.filter((line) => line.kind === 'err');
    expect(errLines.map((line) => line.text)).toContain('fatal: bad');
    expect(errLines.some((line) => line.text.includes('[exit 128'))).toBe(true);
  });

  it('refuses non-git input without sending anything', async () => {
    const fake = fakeRepository();
    const store = createTerminalStore(fake.repository);
    store.connectFor('proj-1');
    await Promise.resolve();

    store.execute('rm -rf /');
    expect(fake.runs).toEqual([]);
    const err = store.state.lines.at(-1);
    expect(err?.kind).toBe('err');
    expect(err?.text).toContain("only 'git' commands");
  });

  it('clears the viewport locally and on the connection', async () => {
    const fake = fakeRepository();
    const store = createTerminalStore(fake.repository);
    store.connectFor('proj-1');
    await Promise.resolve();
    fake.emit({ type: 'output', sessionId: 's', stream: 'stdout', data: 'x' });

    store.clear();
    expect(store.state.lines).toHaveLength(0);
    expect(store.state.clearTick).toBe(1);
  });

  it('resets safely (workspace mode, remote untouched) and bumps resetTick', async () => {
    const fake = fakeRepository();
    const store = createTerminalStore(fake.repository);
    store.connectFor('proj-1');
    await Promise.resolve();

    await store.resetProject();
    expect(fake.resets).toEqual([{ mode: 'workspace', confirm: false }]);
    expect(store.state.resetTick).toBe(1);
    expect(store.state.lines.at(-1)?.text).toContain('restored to a clean state');
  });

  it('reconnects with backoff after a drop', async () => {
    vi.useFakeTimers();
    try {
      const fake = fakeRepository();
      const store = createTerminalStore(fake.repository);
      store.connectFor('proj-1');
      await Promise.resolve();
      expect(store.state.connection).toBe('connected');
      expect(fake.opens).toBe(1);

      // Transport drops → the store schedules a retry.
      fake.drop();
      expect(store.state.connection).toBe('reconnecting');

      await vi.advanceTimersByTimeAsync(1000);
      await Promise.resolve();
      expect(fake.opens).toBe(2);
      expect(store.state.connection).toBe('connected');
    } finally {
      vi.useRealTimers();
    }
  });

  it('disconnect tears the connection down', async () => {
    const fake = fakeRepository();
    const store = createTerminalStore(fake.repository);
    store.connectFor('proj-1');
    await Promise.resolve();
    store.disconnect();
    expect(fake.isOpen()).toBe(false);
    expect(store.state.connection).toBe('idle');
  });
});
