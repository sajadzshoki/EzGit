/**
 * HTTP API contracts between the web app and the API.
 *
 * All REST endpoints return an `ApiResult<T>` envelope. Error payloads use
 * stable `ErrorCode`s so clients can branch on `code`, never on message text.
 */

import type { ErrorCode } from './errors.js';

export interface ApiSuccess<T> {
  data: T;
  meta?: ApiMeta;
}

export interface ApiMeta {
  /** Cursor for paginated collections. */
  nextCursor?: string | null;
  /** Total item count when cheaply available. */
  total?: number;
}

export interface ApiErrorBody {
  code: ErrorCode;
  /** Human-readable message (English; client localizes via `code`). */
  message: string;
  /** Structured details safe to show to the client (never secrets). */
  details?: Record<string, unknown>;
}

export interface ApiFailure {
  error: ApiErrorBody;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

export function isApiSuccess<T>(result: ApiResult<T>): result is ApiSuccess<T> {
  return 'data' in result;
}
