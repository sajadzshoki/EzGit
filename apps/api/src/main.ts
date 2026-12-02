/**
 * API entrypoint (docs/ARCHITECTURE.md §4). Binds 0.0.0.0 so the dev server
 * is reachable through sandboxed previews.
 */
import { randomUUID } from 'node:crypto';

import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { NestFactory } from '@nestjs/core';

import { rateLimit } from './common/rate-limit.js';
import { securityHeaders } from './common/security-headers.js';

import { AppModule, env } from './app.module.js';
import { createLogger, PinoLoggerService } from './common/logger.js';
import { attachTerminalGateway } from './execution/terminal.gateway.js';
import { EXECUTION_SERVICE, type ExecutionService } from './execution/execution.service.js';
import { SESSION_SERVICE, type SessionService } from './auth/session.service.js';
import { DATABASE, type Database } from './db/database.port.js';

async function bootstrap(): Promise<void> {
  const logger = createLogger(process.env['NODE_ENV'] === 'development' ? 'debug' : 'info');
  const app = await NestFactory.create(AppModule, {
    logger: new PinoLoggerService(logger),
    bufferLogs: true,
  });

  app.use(cookieParser());
  // Request-id correlation (logs + responses share one id).
  app.use((req: Request, res: Response, next: NextFunction) => {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && incoming.length <= 64 ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    next();
  });
  app.use(securityHeaders({ hsts: env.NODE_ENV === 'production' }));
  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
  });

  // Per-IP budgets (docs/SECURITY.md §7): baseline + stricter limits on
  // sensitive surfaces (auth, repo creation, command dispatch, validation).
  app.use(rateLimit('api:baseline', { max: 300, windowMs: 60_000 }));
  app.use('/api/v1/auth', rateLimit('api:auth', { max: 20, windowMs: 60_000 }));
  app.use(
    '/api/v1/projects',
    rateLimit('api:projects-write', { max: 10, windowMs: 60_000 }, (req) =>
      req.method === 'POST' ? (req.ip ?? 'unknown') : null,
    ),
  );
  app.use(
    '/api/v1/projects',
    rateLimit('api:exec', { max: 120, windowMs: 60_000 }, (req) =>
      req.path.includes('/execution/') ? (req.ip ?? 'unknown') : null,
    ),
  );
  app.use('/api/v1/learning', rateLimit('api:learning', { max: 60, windowMs: 60_000 }));

  await app.listen(env.PORT, '0.0.0.0');

  // Raw ws terminal gateway on the same HTTP server (docs/ARCHITECTURE.md §4.2).
  const execution = app.get<ExecutionService>(EXECUTION_SERVICE);
  const sessions = app.get<SessionService>(SESSION_SERVICE);
  const database = app.get<Database>(DATABASE);
  attachTerminalGateway(app.getHttpServer(), {
    execution,
    resolveUser: async (token) => {
      if (token === undefined) return null;
      const session = await sessions.validate(token);
      return session === null ? null : database.findUserById(session.userId);
    },
    allowedOrigin: env.WEB_ORIGIN,
  });

  logger.info(`ezgit-api listening on 0.0.0.0:${env.PORT} (web origin ${env.WEB_ORIGIN})`);

  // Graceful shutdown (docs/ARCHITECTURE.md §4): stop accepting connections,
  // let in-flight requests drain, then disconnect the database.
  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`received ${signal} — draining`);
    void app
      .close()
      .then(() => database.disconnect())
      .catch(() => undefined)
      .finally(() => process.exit(0));
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

void bootstrap();
