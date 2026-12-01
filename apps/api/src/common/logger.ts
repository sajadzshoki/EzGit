/**
 * Structured JSON logging (docs/DEVELOPMENT-GUIDELINES.md §7) with mandatory
 * redaction of tokens, cookies, and Authorization headers. `PinoLoggerService`
 * adapts pino to Nest's LoggerService interface.
 */
import type { LoggerService } from '@nestjs/common';
import pino from 'pino';

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'accessToken',
  'access_token',
  'token',
  'tokenHash',
  'encryptedAccessToken',
  'clientSecret',
  'GITHUB_APP_CLIENT_SECRET',
  'GITHUB_APP_PRIVATE_KEY',
];

export function createLogger(level = 'info'): pino.Logger {
  return pino({
    level: process.env['NODE_ENV'] === 'test' ? 'silent' : level,
    redact: { paths: REDACT_PATHS, censor: '[redacted]' },
    base: { service: 'ezgit-api' },
  });
}

export type Logger = pino.Logger;

export class PinoLoggerService implements LoggerService {
  readonly #logger: pino.Logger;

  constructor(logger: pino.Logger) {
    this.#logger = logger;
  }

  log(message: unknown, ...rest: unknown[]): void {
    this.#logger.info(rest.length > 0 ? [message, ...rest] : message);
  }
  error(message: unknown, ...rest: unknown[]): void {
    this.#logger.error(rest.length > 0 ? [message, ...rest] : message);
  }
  warn(message: unknown, ...rest: unknown[]): void {
    this.#logger.warn(rest.length > 0 ? [message, ...rest] : message);
  }
  debug(message: unknown, ...rest: unknown[]): void {
    this.#logger.debug(rest.length > 0 ? [message, ...rest] : message);
  }
  verbose(message: unknown, ...rest: unknown[]): void {
    this.#logger.trace(rest.length > 0 ? [message, ...rest] : message);
  }
  fatal(message: unknown, ...rest: unknown[]): void {
    this.#logger.fatal(rest.length > 0 ? [message, ...rest] : message);
  }
}
