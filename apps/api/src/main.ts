/**
 * API entrypoint (docs/ARCHITECTURE.md §4). Binds 0.0.0.0 so the dev server
 * is reachable through sandboxed previews.
 */
import cookieParser from 'cookie-parser';
import { NestFactory } from '@nestjs/core';

import { AppModule, env } from './app.module.js';
import { createLogger, PinoLoggerService } from './common/logger.js';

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
  logger.info(`ezgit-api listening on 0.0.0.0:${env.PORT} (web origin ${env.WEB_ORIGIN})`);
}

void bootstrap();
