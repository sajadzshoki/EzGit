/**
 * GitHub API client — the ONLY place HTTP calls to GitHub happen
 * (docs/GITHUB-INTEGRATION.md). Everything here is server-side; tokens never
 * leave this layer. `fetch` is injectable so tests run offline against
 * fixtures (docs/DEVELOPMENT-GUIDELINES.md §8).
 */
import { AppError } from '@ezgit/shared-types';

import type { Env } from '../config/env.js';

export interface GitHubUser {
  id: number;
  login: string;
  avatarUrl: string | null;
  name: string | null;
}

export interface GitHubRepo {
  id: number;
  fullName: string;
  htmlUrl: string;
  private: boolean;
  permissions: { admin: boolean; push: boolean };
}

export interface OAuthTokenResult {
  accessToken: string;
  /** Seconds until expiry; null = non-expiring (classic OAuth token). */
  expiresInSeconds: number | null;
  scope: string;
}

export type FetchLike = typeof fetch;

const IDEMPOTENT_METHODS = new Set(['GET', 'HEAD']);
const MAX_RETRIES = 2;
const BACKOFF_BASE_MS = 250;

export class GitHubClient {
  readonly #env: Env;
  readonly #fetch: FetchLike;

  constructor(env: Env, fetchImpl: FetchLike = fetch) {
    this.#env = env;
    this.#fetch = fetchImpl;
  }

  // ── OAuth (docs/GITHUB-INTEGRATION.md §2) ─────────────────────────────

  authorizeUrl(state: string, redirectUri: string): string {
    const params = new URLSearchParams({
      client_id: this.#env.GITHUB_APP_CLIENT_ID,
      redirect_uri: redirectUri,
      state,
      // GitHub Apps use fine-grained App permissions instead of OAuth scopes;
      // `scope` stays empty (least privilege — §3).
    });
    return `${this.#env.GITHUB_OAUTH_AUTHORIZE_URL}?${params.toString()}`;
  }

  async exchangeCode(code: string, redirectUri: string): Promise<OAuthTokenResult> {
    const response = await this.#request(
      'POST',
      this.#env.GITHUB_OAUTH_TOKEN_URL,
      {
        client_id: this.#env.GITHUB_APP_CLIENT_ID,
        client_secret: this.#env.GITHUB_APP_CLIENT_SECRET,
        code,
        redirect_uri: redirectUri,
      },
      { accept: 'application/json', skipAuth: true },
    );
    const body = (await response.json()) as Record<string, unknown>;
    const accessToken = body['access_token'];
    if (typeof accessToken !== 'string') {
      const description =
        typeof body['error_description'] === 'string'
          ? body['error_description']
          : 'no token in response';
      throw new AppError('GITHUB_UPSTREAM_ERROR', {
        message: `GitHub token exchange failed: ${description}`,
      });
    }
    return {
      accessToken,
      expiresInSeconds: typeof body['expires_in'] === 'number' ? body['expires_in'] : null,
      scope: typeof body['scope'] === 'string' ? body['scope'] : '',
    };
  }

  /** Best-effort token revocation (OAuth App / GitHub App credentials). */
  async revokeToken(accessToken: string): Promise<void> {
    const url = `${this.#env.GITHUB_API_URL}/applications/${encodeURIComponent(this.#env.GITHUB_APP_CLIENT_ID)}/token`;
    await this.#request(
      'DELETE',
      url,
      { access_token: accessToken },
      {
        skipAuth: true,
        basicAuth: `${this.#env.GITHUB_APP_CLIENT_ID}:${this.#env.GITHUB_APP_CLIENT_SECRET}`,
        // Revocation is idempotent — a 404 means "already gone".
        tolerate: [404],
      },
    );
  }

  // ── Authenticated user / repository operations ────────────────────────

  async getAuthenticatedUser(token: string): Promise<GitHubUser> {
    const body = await this.#json('GET', `${this.#env.GITHUB_API_URL}/user`, token);
    const record = body as Record<string, unknown>;
    return {
      id: Number(record['id']),
      login: String(record['login']),
      avatarUrl: typeof record['avatar_url'] === 'string' ? record['avatar_url'] : null,
      name: typeof record['name'] === 'string' ? record['name'] : null,
    };
  }

  async createRepository(
    token: string,
    input: { name: string; description: string },
  ): Promise<GitHubRepo> {
    const body = await this.#json(
      'POST',
      `${this.#env.GITHUB_API_URL}/user/repos`,
      token,
      {
        name: input.name,
        description: input.description,
        // Product decision (ROADMAP #3): public, under the user's account.
        private: false,
        has_issues: true,
        has_projects: false,
        has_wiki: false,
        auto_init: true,
      },
      { tolerate: [422] },
    );
    const record = body as Record<string, unknown>;
    if (record['name'] === undefined) {
      // 422 — inspect the error payload for a name collision (§6).
      const errors = JSON.stringify(record);
      if (/name_already_exists|already exists/i.test(errors)) {
        throw new AppError('PROJECT_NAME_COLLISION', {
          message: `Repository "${input.name}" already exists on GitHub`,
          details: { name: input.name },
        });
      }
      throw new AppError('GITHUB_UPSTREAM_ERROR', {
        message: 'GitHub rejected repository creation',
        details: { body: errors.slice(0, 300) },
      });
    }
    return this.#toRepo(record);
  }

  async getRepository(token: string, owner: string, repo: string): Promise<GitHubRepo | null> {
    try {
      const body = await this.#json(
        'GET',
        `${this.#env.GITHUB_API_URL}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
        token,
        undefined,
        { tolerate: [404] },
      );
      const record = body as Record<string, unknown>;
      if (record['id'] === undefined) return null; // tolerated 404
      return this.#toRepo(record);
    } catch (error) {
      if (error instanceof AppError && error.code === 'NOT_FOUND') return null;
      throw error;
    }
  }

  async deleteRepository(token: string, owner: string, repo: string): Promise<void> {
    await this.#request(
      'DELETE',
      `${this.#env.GITHUB_API_URL}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      undefined,
      { token, tolerate: [404] },
    );
  }

  // ── Internals ─────────────────────────────────────────────────────────

  #toRepo(record: Record<string, unknown>): GitHubRepo {
    const permissions = (record['permissions'] ?? {}) as Record<string, unknown>;
    return {
      id: Number(record['id']),
      fullName: String(record['full_name']),
      htmlUrl: String(record['html_url']),
      private: Boolean(record['private']),
      permissions: {
        admin: Boolean(permissions['admin']),
        push: Boolean(permissions['push']),
      },
    };
  }

  async #json(
    method: string,
    url: string,
    token: string | undefined,
    body?: unknown,
    options?: { tolerate?: number[] },
  ): Promise<unknown> {
    const response = await this.#request(method, url, body, { token, ...options });
    if (response.status === 204) return {};
    return response.json();
  }

  async #request(
    method: string,
    url: string,
    body?: unknown,
    options?: {
      token?: string;
      accept?: string;
      skipAuth?: boolean;
      basicAuth?: string;
      tolerate?: number[];
    },
  ): Promise<Response> {
    const tolerate = new Set(options?.tolerate ?? []);
    let attempt = 0;
    let lastError: unknown;

    while (attempt <= MAX_RETRIES) {
      try {
        const headers: Record<string, string> = {
          accept: options?.accept ?? 'application/vnd.github+json',
          'x-github-api-version': '2022-11-28',
          'user-agent': 'ezgit-api',
        };
        if (options?.basicAuth !== undefined) {
          headers['authorization'] = `Basic ${Buffer.from(options.basicAuth).toString('base64')}`;
        } else if (!options?.skipAuth && options?.token !== undefined) {
          headers['authorization'] = `Bearer ${options.token}`;
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers['content-type'] = 'application/json';
        }

        const response = await this.#fetch(url, { method, headers, body: payload });

        if (response.ok || tolerate.has(response.status)) {
          return response;
        }
        throw this.#mapError(response, url);
      } catch (error) {
        // Network failures surface as GITHUB_UPSTREAM_ERROR (§6 error mapping).
        const wrapped =
          error instanceof TypeError
            ? new AppError('GITHUB_UPSTREAM_ERROR', {
                message: `GitHub unreachable (${url})`,
                cause: error,
              })
            : error;
        lastError = wrapped;
        const retryable = wrapped instanceof AppError && wrapped.code === 'GITHUB_UPSTREAM_ERROR';
        if (!retryable || !IDEMPOTENT_METHODS.has(method) || attempt === MAX_RETRIES) {
          throw wrapped;
        }
        attempt += 1;
        const backoff = BACKOFF_BASE_MS * 2 ** (attempt - 1) * (0.5 + Math.random());
        await new Promise((resolve) => setTimeout(resolve, backoff));
      }
    }
    /* istanbul ignore next -- loop always returns or throws */
    throw lastError;
  }

  #mapError(response: Response, url: string): AppError {
    // Rate-limit state is surfaced via headers even on failures (§6).
    const retryAfter = response.headers.get('retry-after');
    const rateRemaining = response.headers.get('x-ratelimit-remaining');
    switch (response.status) {
      case 401:
      case 403:
        if (rateRemaining === '0' || response.status === 403) {
          // 403 with exhausted quota is a rate limit, not a permission issue.
          if (rateRemaining === '0' || retryAfter !== null) {
            return new AppError('GITHUB_RATE_LIMITED', {
              message: `GitHub rate limit exceeded (${url})`,
              details: retryAfter !== null ? { retryAfterSeconds: Number(retryAfter) } : undefined,
            });
          }
        }
        return new AppError('GITHUB_PERMISSION_DENIED', {
          message: `GitHub denied access (${response.status}) for ${url}`,
        });
      case 404:
        return new AppError('NOT_FOUND', { message: `GitHub resource not found: ${url}` });
      case 429:
        return new AppError('GITHUB_RATE_LIMITED', {
          message: `GitHub throttled the request (${url})`,
          details: retryAfter !== null ? { retryAfterSeconds: Number(retryAfter) } : undefined,
        });
      default:
        return new AppError('GITHUB_UPSTREAM_ERROR', {
          message: `GitHub API error ${response.status} for ${url}`,
        });
    }
  }
}

/** DI token (explicit injection — no decorator metadata). */
export const GITHUB_CLIENT = Symbol('GITHUB_CLIENT');
