/**
 * Terminal WebSocket gateway — a RAW `ws` server on `/ws/terminal` attached
 * to the Nest HTTP server (docs/ARCHITECTURE.md §4.2: "uses the raw `ws`
 * library; NestJS gateway decorators are not used").
 *
 * Responsibilities: session-cookie authentication, origin checks, project
 * ownership validation (via ExecutionService), message relay to the worker's
 * event stream, and typed terminal message handling. Ownership is enforced
 * here AND again in the worker — defense in depth (docs/SECURITY.md §3).
 */
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';

import type { SessionEvent, TerminalClientMessage } from '@ezgit/git-core';
import { WebSocketServer, type WebSocket } from 'ws';

import { SESSION_COOKIE } from '../auth/session.service.js';
import type { UserRecord } from '../db/database.port.js';
import type { ExecutionPort } from './execution.service.js';

export interface TerminalGatewayDeps {
  execution: ExecutionPort;
  /** Resolves the session cookie to a user (auth layer). */
  resolveUser: (sessionToken: string | undefined) => Promise<UserRecord | null>;
  /** When set, the Origin header must match this origin (or be absent). */
  allowedOrigin?: string | undefined;
}

export function attachTerminalGateway(
  server: HttpServer,
  deps: TerminalGatewayDeps,
): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(request.url ?? '/', 'http://localhost');

    if (url.pathname !== '/ws/terminal') {
      socket.destroy();
      return;
    }

    // Origin check (CSWSH defense): browsers always send Origin on upgrades.
    const origin = request.headers.origin;
    if (deps.allowedOrigin !== undefined && origin !== undefined && origin !== deps.allowedOrigin) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    const projectId = url.searchParams.get('projectId');
    const sessionToken = parseCookie(request.headers.cookie ?? '')[SESSION_COOKIE];
    if (projectId === null || projectId === '' || sessionToken === undefined) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    void deps
      .resolveUser(sessionToken)
      .then((user) => {
        if (user === null) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }
        wss.handleUpgrade(request, socket, head, (ws) => {
          void handleConnection(ws, user, projectId, deps);
        });
      })
      .catch(() => {
        socket.destroy();
      });
  });

  return wss;
}

async function handleConnection(
  ws: WebSocket,
  user: UserRecord,
  projectId: string,
  deps: TerminalGatewayDeps,
): Promise<void> {
  const outbox: string[] = [];
  const send = (event: SessionEvent | { type: 'attached'; projectId: string }): void => {
    const frame = JSON.stringify(event);
    if (ws.readyState === ws.OPEN) {
      ws.send(frame);
    } else if (ws.readyState === ws.CONNECTING) {
      outbox.push(frame); // flush when the handshake completes
    }
  };
  ws.on('open', () => {
    for (const frame of outbox.splice(0)) ws.send(frame);
  });

  // Command-dispatch throttle per connection (docs/SECURITY.md §7): a
  // learner cannot flood the worker through the socket. 60 runs/minute.
  let runWindowStart = Date.now();
  let runCount = 0;
  const RUN_LIMIT = 60;
  const RUN_WINDOW_MS = 60_000;

  let detach: (() => void) | null = null;
  try {
    detach = await deps.execution.openEvents(user.id, projectId, (event) => send(event));
  } catch (error) {
    send(errorEvent(projectId, error));
    ws.close();
    return;
  }

  ws.on('message', (raw) => {
    let message: TerminalClientMessage;
    try {
      message = JSON.parse(raw.toString()) as TerminalClientMessage;
    } catch {
      send(errorEvent(projectId, new Error('malformed message')));
      return;
    }

    switch (message.type) {
      case 'run': {
        if (!Array.isArray(message.args) || message.args.length === 0) {
          send(errorEvent(projectId, new Error('args required')));
          return;
        }
        const now = Date.now();
        if (now - runWindowStart > RUN_WINDOW_MS) {
          runWindowStart = now;
          runCount = 0;
        }
        runCount += 1;
        if (runCount > RUN_LIMIT) {
          send(errorEvent(projectId, new Error('rate limit: too many commands — wait a moment')));
          return;
        }
        void deps.execution.runCommand(user.id, projectId, message.args).catch((error: unknown) => {
          send(errorEvent(projectId, error));
        });
        return;
      }
      case 'clear':
        // Presentation-only: the browser clears its own terminal.
        return;
      case 'resize':
        // Reserved for pty-backed sessions; no-op in the exec-per-command model.
        return;
      case 'input':
        // stdin is closed in v1 (no interactive commands).
        send(errorEvent(projectId, new Error('interactive input is not supported')));
        return;
      default:
        send(errorEvent(projectId, new Error('unknown message type')));
    }
  });

  ws.on('close', () => {
    detach?.();
  });
}

function errorEvent(projectId: string, error: unknown): SessionEvent {
  return {
    type: 'error',
    sessionId: projectId,
    code: (error as { code?: string }).code ?? 'INTERNAL_ERROR',
    message: (error as Error).message ?? 'execution error',
  };
}

/** Minimal cookie header parser (no external dependency). */
export function parseCookie(header: string): Record<string, string> {
  const jar: Record<string, string> = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > 0) {
      jar[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return jar;
}
