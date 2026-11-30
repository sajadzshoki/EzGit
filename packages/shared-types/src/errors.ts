/**
 * Shared error model.
 *
 * Standards (docs/DEVELOPMENT-GUIDELINES.md §Error handling):
 * - Modules throw `AppError` (or subclasses) — never raw strings or plain
 *   `Error` across module boundaries.
 * - `code` values are stable API surface: add codes, never repurpose them.
 * - `message` is developer-facing English; end-user localization keys off `code`.
 * - `details` must never contain secrets or raw GitHub tokens.
 */

export type ErrorCode =
  // Generic
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  // GitHub integration
  | 'GITHUB_NOT_CONNECTED'
  | 'GITHUB_PERMISSION_DENIED'
  | 'GITHUB_RATE_LIMITED'
  | 'GITHUB_UPSTREAM_ERROR'
  // Projects & execution
  | 'PROJECT_NAME_COLLISION'
  | 'EXECUTION_SESSION_NOT_FOUND'
  | 'EXECUTION_SESSION_LIMIT'
  | 'COMMAND_NOT_ALLOWED'
  | 'EXECUTION_TIMEOUT'
  | 'EXECUTION_RESOURCE_LIMIT';

const HTTP_STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  GITHUB_NOT_CONNECTED: 409,
  GITHUB_PERMISSION_DENIED: 403,
  GITHUB_RATE_LIMITED: 429,
  GITHUB_UPSTREAM_ERROR: 502,
  PROJECT_NAME_COLLISION: 409,
  EXECUTION_SESSION_NOT_FOUND: 404,
  EXECUTION_SESSION_LIMIT: 429,
  COMMAND_NOT_ALLOWED: 403,
  EXECUTION_TIMEOUT: 504,
  EXECUTION_RESOURCE_LIMIT: 429,
};

export interface AppErrorOptions {
  message?: string;
  details?: Record<string, unknown>;
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly httpStatus: number;
  readonly details: Record<string, unknown> | undefined;

  constructor(code: ErrorCode, options: AppErrorOptions = {}) {
    super(options.message ?? code, options.cause !== undefined ? { cause: options.cause } : {});
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = HTTP_STATUS_BY_CODE[code];
    this.details = options.details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Maps an ErrorCode to its HTTP status. */
export function httpStatusForCode(code: ErrorCode): number {
  return HTTP_STATUS_BY_CODE[code];
}
