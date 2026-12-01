/**
 * Internal worker API (docs/ARCHITECTURE.md §4.2): REST for session CRUD and
 * file access, WebSocket for event streaming. Bearer-token protected; not
 * reachable from the internet.
 */
import express from 'express';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer } from 'ws';

import type { GitCommandRequest, ResetMode, SessionEvent } from '@ezgit/git-core';

import type { WorkerEnv } from './env.js';
import { SessionManager, SessionPolicyError } from './session-manager.js';

const ERROR_STATUS: Record<string, number> = {
  COMMAND_NOT_ALLOWED: 403,
  VALIDATION_FAILED: 400,
  EXECUTION_SESSION_NOT_FOUND: 404,
  EXECUTION_SESSION_LIMIT: 429,
  EXECUTION_TIMEOUT: 504,
  EXECUTION_RESOURCE_LIMIT: 429,
  GITHUB_PERMISSION_DENIED: 403,
  GITHUB_UPSTREAM_ERROR: 502,
  CONFLICT: 409,
};

export function createWorkerApp(manager: SessionManager, env: WorkerEnv): express.Express {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Service-token auth on every internal route.
  app.use((request, response, next) => {
    const auth = request.headers.authorization;
    if (auth !== `Bearer ${env.EZGIT_WORKER_TOKEN}`) {
      response
        .status(401)
        .json({ error: { code: 'UNAUTHENTICATED', message: 'bad service token' } });
      return;
    }
    next();
  });

  app.get('/internal/health', (_request, response) => {
    response.json({ data: { status: 'ok', service: 'ezgit-execution-worker' } });
  });

  app.post('/internal/sessions', async (request, response) => {
    try {
      const body = request.body as Record<string, unknown>;
      const info = await manager.createSession({
        userId: String(body['userId'] ?? ''),
        projectId: String(body['projectId'] ?? ''),
        repoFullName: String(body['repoFullName'] ?? ''),
        repoUrl: String(body['repoUrl'] ?? ''),
        gitCredential: typeof body['gitCredential'] === 'string' ? body['gitCredential'] : null,
      });
      response.status(201).json({ data: info });
    } catch (error) {
      respondError(response, error);
    }
  });

  app.get('/internal/sessions/:id', (request, response) => {
    try {
      const info = manager.getSession(request.params.id, String(request.query['userId'] ?? ''));
      response.json({ data: info });
    } catch (error) {
      respondError(response, error);
    }
  });

  app.post('/internal/sessions/:id/commands', async (request, response) => {
    try {
      const body = request.body as Record<string, unknown>;
      const command: GitCommandRequest = {
        binary: 'git',
        args: Array.isArray(body['args']) ? (body['args'] as string[]) : [],
        ...(typeof body['timeoutMs'] === 'number' ? { timeoutMs: body['timeoutMs'] } : {}),
      };
      const result = await manager.runCommand(
        request.params.id,
        String(body['userId'] ?? ''),
        command,
      );
      response.json({ data: result });
    } catch (error) {
      respondError(response, error);
    }
  });

  app.post('/internal/sessions/:id/reset', async (request, response) => {
    try {
      const body = request.body as Record<string, unknown>;
      const info = await manager.resetSession(
        request.params.id,
        String(body['userId'] ?? ''),
        (body['mode'] ?? 'workspace') as ResetMode,
        body['confirmRemoteReset'] === true,
      );
      response.json({ data: info });
    } catch (error) {
      respondError(response, error);
    }
  });

  app.delete('/internal/sessions/:id', async (request, response) => {
    try {
      await manager.destroySession(request.params.id);
      response.json({ data: { destroyed: true } });
    } catch (error) {
      respondError(response, error);
    }
  });

  app.get('/internal/sessions/:id/files', async (request, response) => {
    try {
      const nodes = await manager.listFiles(
        request.params.id,
        String(request.query['userId'] ?? ''),
        String(request.query['path'] ?? ''),
      );
      response.json({ data: { nodes } });
    } catch (error) {
      respondError(response, error);
    }
  });

  app.get('/internal/sessions/:id/file', async (request, response) => {
    try {
      const preview = await manager.readFile(
        request.params.id,
        String(request.query['userId'] ?? ''),
        String(request.query['path'] ?? ''),
        Number(request.query['maxBytes'] ?? 65_536),
      );
      response.json({ data: preview });
    } catch (error) {
      respondError(response, error);
    }
  });

  return app;
}

/** Attaches the per-session event stream to an HTTP server. */
export function attachWorkerWebSocket(
  server: HttpServer,
  manager: SessionManager,
  env: WorkerEnv,
): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', 'http://internal');
    const auth = request.headers.authorization ?? String(url.searchParams.get('token') ?? '');
    if (
      auth !== `Bearer ${env.EZGIT_WORKER_TOKEN}` ||
      !url.pathname.startsWith('/internal/sessions/')
    ) {
      socket.destroy();
      return;
    }
    const sessionId = url.pathname.split('/')[3] ?? '';
    const userId = String(url.searchParams.get('userId') ?? '');
    wss.handleUpgrade(request, socket, head, (ws) => {
      let detach: (() => void) | null = null;
      try {
        detach = manager.attach(sessionId, userId, (event: SessionEvent) => {
          if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(event));
        });
      } catch (error) {
        ws.send(
          JSON.stringify({
            type: 'error',
            sessionId,
            code: (error as SessionPolicyError).code ?? 'INTERNAL_ERROR',
            message: (error as Error).message,
          }),
        );
        ws.close();
        return;
      }
      ws.on('close', () => detach?.());
    });
  });

  return wss;
}

function respondError(response: express.Response, error: unknown): void {
  if (error instanceof SessionPolicyError) {
    response
      .status(ERROR_STATUS[error.code] ?? 400)
      .json({ error: { code: error.code, message: error.message } });
    return;
  }
  response
    .status(500)
    .json({ error: { code: 'INTERNAL_ERROR', message: (error as Error).message } });
}
