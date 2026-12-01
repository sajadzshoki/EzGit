/**
 * Typed API client for the EZgit REST API (docs/ARCHITECTURE.md §5).
 *
 * - Requests are same-origin (`/api/v1`); the Nuxt dev proxy forwards them to
 *   the API server. The browser only ever holds the httpOnly session cookie —
 *   tokens never appear here (docs/SECURITY.md §2).
 * - Responses arrive as `ApiResult<T>` envelopes; failures are normalized to
 *   `AppError` so stores can branch on stable `ErrorCode`s.
 * - Client-side only: session bootstrap runs in onMounted to keep SSR simple.
 */
import type { ApiFailure, ApiSuccess, ErrorCode } from '@ezgit/shared-types';
import { AppError, isApiSuccess } from '@ezgit/shared-types';

export class ApiClient {
  readonly #baseUrl: string;
  readonly #fetch: typeof $fetch;

  constructor(baseUrl = '/api/v1', fetchImpl?: typeof $fetch) {
    this.#baseUrl = baseUrl;
    // Resolved lazily: Nuxt installs `$fetch` at runtime; tests inject their own.
    this.#fetch = fetchImpl ?? resolveFetch();
  }

  get<T>(path: string): Promise<T> {
    return this.#request<T>('GET', path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.#request<T>('POST', path, body);
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.#request<T>('PATCH', path, body);
  }

  delete<T>(path: string): Promise<T> {
    return this.#request<T>('DELETE', path);
  }

  async #request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
  ): Promise<T> {
    let result: ApiSuccess<T> | ApiFailure;
    try {
      result = await this.#fetch<ApiSuccess<T> | ApiFailure>(`${this.#baseUrl}${path}`, {
        method,
        ...(body !== undefined ? { body } : {}),
        credentials: 'include',
      });
    } catch (cause) {
      // Network failure or an error response parsed as an exception.
      const maybeFailure = (cause as { data?: ApiFailure }).data;
      if (maybeFailure?.error !== undefined) {
        throw toAppError(maybeFailure);
      }
      throw new AppError('GITHUB_UPSTREAM_ERROR', {
        message: `API unreachable (${method} ${path})`,
        cause,
      });
    }
    if (!isApiSuccess(result)) {
      throw toAppError(result);
    }
    return result.data;
  }
}

function resolveFetch(): typeof $fetch {
  const fromGlobal = (globalThis as { $fetch?: typeof $fetch }).$fetch;
  if (fromGlobal !== undefined) return fromGlobal;
  return (() =>
    Promise.reject(
      new AppError('GITHUB_UPSTREAM_ERROR', { message: 'No fetch implementation available' }),
    )) as unknown as typeof $fetch;
}

function toAppError(failure: ApiFailure): AppError {
  return new AppError(failure.error.code as ErrorCode, {
    message: failure.error.message,
    details: failure.error.details,
  });
}

let sharedClient: ApiClient | null = null;

/** App-wide API client (created lazily; tests construct their own). */
export function useApiClient(): ApiClient {
  sharedClient ??= new ApiClient();
  return sharedClient;
}
