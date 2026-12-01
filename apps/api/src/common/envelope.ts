/**
 * ApiResult envelope interceptor + catch-all exception filter
 * (docs/ARCHITECTURE.md §5).
 */
import type {
  ArgumentsHost,
  CallHandler,
  ExecutionContext,
  ExceptionFilter,
  NestInterceptor,
} from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { apiSuccess, toHttpException } from './http.js';

@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((data) => (data === undefined ? data : apiSuccess(data))));
  }
}

@Injectable()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const httpException = toHttpException(error);
    response.status(httpException.getStatus()).json(httpException.getResponse());
  }
}
