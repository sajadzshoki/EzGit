/**
 * Terminal WebSocket gateway tests — auth, origin checks, ownership, and
 * message relay (docs/GIT-ENGINE.md §6).
 */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { SessionEvent, SessionInfo } from '@ezgit/git-core';
import WebSocket from 'ws';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { UserRecord } from '../db/database.port.js';
import type { ExecutionPort } from './execution.service.js';
import { attachTerminalGateway } from './terminal.gateway.js';

const USER: UserRecord = {
  id: 'user-1',
  displayName: 'Ada',
  avatarUrl: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function fakeExecution() {
  const runs: string[][] = [];
  const events: SessionEvent[] = [];
  let emit: ((event: SessionEvent) => void) | null = null;
  const execution: ExecutionPort = {
    async ensureSession(): Promise<SessionInfo> {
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
    async runCommand(_userId, _projectId, args) {
      runs.push(args);
      emit?.({
        type: 'output',
        sessionId: 'session-1',
        stream: 'stdout',
        data: `ran ${args.join(' ')}\r\n`,
      });
      return { commandId: 'cmd-1', exitCode: 0, durationMs: 3 };
    },
    async reset() {
      return this.ensureSession('user-1', 'proj-1');
    },
    async listFiles() {
      return [];
    },
    async readFile(_u, _p, path) {
      return { path, content: 'x', truncated: false };
    },
    async openEvents(_userId, _projectId, onEvent) {
      emit = onEvent;
      onEvent({ type: 'ready', sessionId: 'session-1', replay: false });
      return () => {
        emit = null;
      };
    },
    async destroy() {
      emit = null;
    },
  };
  return { execution, runs, events };
}

describe('terminal gateway', () => {
  let server: Server;
  let port: number;
  let worker: ReturnType<typeof fakeExecution>;
  const sockets: WebSocket[] = [];

  beforeEach(async () => {
    worker = fakeExecution();
    server = createServer();
    attachTerminalGateway(server, {
      execution: worker.execution,
      resolveUser: async (token) => (token === 'valid-session-token' ? USER : null),
      allowedOrigin: 'http://localhost:3000',
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  interface TestSocket {
    socket: WebSocket;
    next(): Promise<Record<string, unknown>>;
  }

  /** Opens a socket with a message queue attached BEFORE the handshake ends,
   *  so no early frame can race past the test's listeners. */
  function connect(query: string, headers: Record<string, string> = {}): Promise<TestSocket> {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/terminal?${query}`, {
      headers: { cookie: 'ezgit_session=valid-session-token', ...headers },
    });
    sockets.push(socket);
    const queue: Record<string, unknown>[] = [];
    const waiters: Array<(value: Record<string, unknown>) => void> = [];
    socket.on('message', (raw) => {
      const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
      const waiter = waiters.shift();
      if (waiter !== undefined) waiter(parsed);
      else queue.push(parsed);
    });
    const next = (): Promise<Record<string, unknown>> => {
      const queued = queue.shift();
      if (queued !== undefined) return Promise.resolve(queued);
      return new Promise((resolve) => waiters.push(resolve));
    };
    return new Promise<TestSocket>((resolve, reject) => {
      socket.once('open', () => resolve({ socket, next }));
      socket.once('error', reject);
    });
  }

  it('rejects unauthenticated upgrades', async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/terminal?projectId=proj-1`, {
      headers: { cookie: 'ezgit_session=wrong' },
    });
    sockets.push(socket);
    await expect(
      new Promise((resolve, reject) => {
        socket.once('open', resolve);
        socket.once('error', reject);
      }),
    ).rejects.toThrow();
  });

  it('rejects cross-origin upgrades', async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/terminal?projectId=proj-1`, {
      headers: { cookie: 'ezgit_session=valid-session-token', origin: 'http://evil.example' },
    });
    sockets.push(socket);
    await expect(
      new Promise((resolve, reject) => {
        socket.once('open', resolve);
        socket.once('error', reject);
      }),
    ).rejects.toThrow();
  });

  it('streams session events to the client', async () => {
    const { next } = await connect('projectId=proj-1');
    const first = await next();
    expect(first).toMatchObject({ type: 'ready', sessionId: 'session-1' });
  });

  it('forwards run commands and relays worker output', async () => {
    const { socket, next } = await connect('projectId=proj-1');
    await next(); // ready

    socket.send(JSON.stringify({ type: 'run', args: ['status', '--short'] }));
    const output = await next();
    expect(output).toMatchObject({ type: 'output', data: 'ran status --short\r\n' });
    expect(worker.runs).toEqual([['status', '--short']]);
  });

  it('rejects malformed and unknown messages with error events', async () => {
    const { socket, next } = await connect('projectId=proj-1');
    await next(); // ready

    socket.send('not-json');
    const malformed = await next();
    expect(malformed).toMatchObject({ type: 'error' });

    socket.send(JSON.stringify({ type: 'teleport' }));
    const unknown = await next();
    expect(unknown).toMatchObject({ type: 'error' });

    socket.send(JSON.stringify({ type: 'run', args: [] }));
    const empty = await next();
    expect(empty).toMatchObject({ type: 'error' });
  });

  it('clears presentation-only messages without errors', async () => {
    const { socket, next } = await connect('projectId=proj-1');
    await next(); // ready
    socket.send(JSON.stringify({ type: 'clear' }));
    socket.send(JSON.stringify({ type: 'resize', cols: 80, rows: 24 }));
    // No error events should arrive; the next event comes from a real run.
    socket.send(JSON.stringify({ type: 'run', args: ['log'] }));
    const output = await next();
    expect(output).toMatchObject({ type: 'output' });
  });
});
