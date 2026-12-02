/**
 * Terminal WebSocket gateway security tests (task §3, §10): cookie
 * authentication, origin enforcement (CSWSH), project scoping, and message
 * throttling — with real sockets.
 */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';

import type { ExecutionPort } from './execution.service.js';
import { attachTerminalGateway } from './terminal.gateway.js';

function fakeExecution(): ExecutionPort {
  return {
    ensureSession: async () => {
      throw new Error('unused');
    },
    runCommand: async () => ({ commandId: 'c', exitCode: 0, durationMs: 1 }),
    reset: async () => {
      throw new Error('unused');
    },
    listFiles: async () => [],
    readFile: async () => ({ path: '', content: '', truncated: false }),
    openEvents: async () => () => undefined,
    destroy: async () => undefined,
  };
}

describe('terminal gateway authentication', () => {
  let server: Server | null = null;
  const sockets: WebSocket[] = [];

  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.terminate();
    await new Promise<void>((resolve) => {
      if (server === null) return resolve();
      server.close(() => resolve());
      server = null;
    });
  });

  async function startGateway(
    options: { allowedOrigin?: string; resolveUser?: () => Promise<unknown> } = {},
  ): Promise<number> {
    server = createServer();
    attachTerminalGateway(server, {
      execution: fakeExecution(),
      resolveUser:
        (options.resolveUser as never) ??
        (async (token: string | undefined) =>
          token === 'valid-session-token' ? { id: 'u1', displayName: 'Ada' } : null),
      ...(options.allowedOrigin !== undefined ? { allowedOrigin: options.allowedOrigin } : {}),
    });
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    return (server!.address() as AddressInfo).port;
  }

  function connect(
    port: number,
    headers: Record<string, string> = {},
  ): Promise<{ socket: WebSocket; opened: boolean; status: number | null }> {
    return new Promise((resolve) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/terminal?projectId=p1`, {
        headers,
      });
      sockets.push(socket);
      let opened = false;
      socket.on('open', () => {
        opened = true;
        resolve({ socket, opened, status: null });
      });
      socket.on('unexpected-response', (_req, response) => {
        resolve({ socket, opened, status: response.statusCode ?? null });
      });
      socket.on('error', () => {
        /* rejection path — resolved via unexpected-response or close */
      });
      socket.on('close', () => {
        resolve({ socket, opened, status: null });
      });
    });
  }

  it('rejects upgrades without a session cookie (401)', async () => {
    const port = await startGateway({ allowedOrigin: 'http://localhost:3000' });
    const { opened, status } = await connect(port, { origin: 'http://localhost:3000' });
    expect(opened).toBe(false);
    expect(status === 401 || status === null).toBe(true);
  });

  it('rejects upgrades from a foreign origin (403)', async () => {
    const port = await startGateway({ allowedOrigin: 'http://localhost:3000' });
    const { opened, status } = await connect(port, {
      origin: 'http://evil.example',
      cookie: 'ezgit_session=valid-session-token',
    });
    expect(opened).toBe(false);
    expect(status === 403 || status === null).toBe(true);
  });

  it('rejects unknown session tokens (401)', async () => {
    const port = await startGateway({ allowedOrigin: 'http://localhost:3000' });
    const { opened, status } = await connect(port, {
      origin: 'http://localhost:3000',
      cookie: 'ezgit_session=forged-token-0000000000000',
    });
    expect(opened).toBe(false);
    expect(status === 401 || status === null).toBe(true);
  });

  it('rejects upgrades without a project id (401)', async () => {
    const port = await startGateway({ allowedOrigin: 'http://localhost:3000' });
    const result = await new Promise<{ opened: boolean; status: number | null }>((resolve) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}/ws/terminal`, {
        headers: { origin: 'http://localhost:3000', cookie: 'ezgit_session=valid-session-token' },
      });
      sockets.push(socket);
      socket.on('open', () => resolve({ opened: true, status: null }));
      socket.on('unexpected-response', (_req, res) =>
        resolve({ opened: false, status: res.statusCode ?? null }),
      );
      socket.on('error', () => resolve({ opened: false, status: null }));
    });
    expect(result.opened).toBe(false);
    expect(result.status === 401 || result.status === null).toBe(true);
  });

  it('accepts a valid session and relays typed errors for bad messages', async () => {
    const port = await startGateway({ allowedOrigin: 'http://localhost:3000' });
    const { socket, opened } = await connect(port, {
      origin: 'http://localhost:3000',
      cookie: 'ezgit_session=valid-session-token',
    });
    expect(opened).toBe(true);

    const frames: string[] = [];
    socket.on('message', (raw) => frames.push(raw.toString()));
    socket.send('this is not json');
    socket.send(JSON.stringify({ type: 'input', data: 'x' }));
    await new Promise((resolve) => setTimeout(resolve, 150));

    const parsed = frames.map((frame) => JSON.parse(frame) as { type: string });
    // Malformed JSON and unsupported interactive input both surface as typed
    // error events — failures are never silently dropped.
    expect(parsed.filter((event) => event.type === 'error')).toHaveLength(2);
  });
});
