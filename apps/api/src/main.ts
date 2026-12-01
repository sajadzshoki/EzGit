/**
 * API entrypoint (docs/ARCHITECTURE.md §4). Binds 0.0.0.0 so the dev server
 * is reachable through sandboxed previews.
 */
import cookieParser from 'cookie-parser';
import { NestFactory } from '@nestjs/core';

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
  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
  });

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
}

void bootstrap();
