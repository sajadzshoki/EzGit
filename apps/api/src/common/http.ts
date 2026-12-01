/**
 * HTTP plumbing: ApiResult envelope (docs/ARCHITECTURE.md §5), AppError →
 * ApiFailure mapping, same-origin enforcement for state-changing requests
 * (docs/SECURITY.md §7), and the session guard.
 *
 * DI note: providers/guards use explicit tokens (`@Inject(TOKEN)`) everywhere
 * so the code works without `emitDecoratorMetadata` under any TS transform
 * (tsc/tsx/vitest).
 */
import type { CanActivate, ExecutionContext, NestMiddleware } from '@nestjs/common';
import { HttpException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { type ApiFailure, type ApiSuccess, AppError, httpStatusForCode } from '@ezgit/shared-types';

import { ENV, type Env } from '../config/env.js';
import type { SessionRecord } from '../db/database.port.js';
import { SESSION_COOKIE, SESSION_SERVICE, type SessionService } from '../auth/session.service.js';

// ── Request augmentation ────────────────────────────────────────────────

export interface AuthedRequest extends Request {
  session?: SessionRecord;
}

// ── Envelope helpers ────────────────────────────────────────────────────

export function apiSuccess<T>(data: T): ApiSuccess<T> {
  return { data };
}

/** Converts any thrown value into an HttpException carrying an ApiFailure. */
export function toHttpException(error: unknown): HttpException {
  if (error instanceof HttpException) return error;
  if (error instanceof AppError) {
    const failure: ApiFailure = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    };
    return new HttpException(failure, error.httpStatus);
  }
  const failure: ApiFailure = {
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  };
  return new HttpException(failure, httpStatusForCode('INTERNAL_ERROR'));
}

// ── Same-origin enforcement (CSRF defense, SECURITY §7) ─────────────────

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class OriginGuardMiddleware implements NestMiddleware {
  readonly #webOrigin: string;

  constructor(@Inject(ENV) env: Env) {
    this.#webOrigin = env.WEB_ORIGIN;
  }

  use(req: Request, _res: Response, next: NextFunction): void {
    if (SAFE_METHODS.has(req.method)) return next();
    const origin = req.headers.origin ?? req.headers.referer;
    if (typeof origin === 'string') {
      try {
        if (new URL(origin).origin !== new URL(this.#webOrigin).origin) {
          next(
            new HttpException(
              { error: { code: 'VALIDATION_FAILED', message: 'Cross-origin request rejected' } },
              403,
            ),
          );
          return;
        }
        return next();
      } catch {
        /* fall through to rejection */
      }
    }
    // No Origin at all on a state-changing request (e.g. curl): reject.
    next(
      new HttpException(
        { error: { code: 'VALIDATION_FAILED', message: 'Missing Origin header' } },
        403,
      ),
    );
  }
}

// ── Session guard ───────────────────────────────────────────────────────

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(SESSION_SERVICE) private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = request.cookies?.[SESSION_COOKIE] as string | undefined;
    if (typeof token !== 'string') throw new UnauthorizedException();
    const session = await this.sessions.validate(token);
    if (session === null) throw new UnauthorizedException();
    request.session = session;
    return true;
  }
}

export function currentSession(request: AuthedRequest): SessionRecord {
  const session = request.session;
  if (session === undefined) throw new UnauthorizedException();
  return session;
}
