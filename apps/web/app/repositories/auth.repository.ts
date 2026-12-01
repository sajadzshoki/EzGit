/**
 * Auth/session repository — data-access seam for identity and the GitHub
 * connection (docs/GITHUB-INTEGRATION.md §2).
 *
 * `ApiAuthRepository` talks to the REST API; `MockAuthRepository` serves the
 * Phase-1 demo state for offline tests. Stores depend on the interface only.
 */

import type { GitHubConnectionInfo, SessionInfo, SessionUser } from '@ezgit/shared-types';

import { ApiClient, useApiClient } from '~/composables/useApi';

export interface AuthRepository {
  /** Current session; `{ authenticated: false }` when signed out. */
  session(): Promise<SessionInfo>;
  /** URL the browser must navigate to in order to connect GitHub. */
  connectUrl(): string;
  disconnect(): Promise<void>;
  signOut(): Promise<void>;
}

export class ApiAuthRepository implements AuthRepository {
  readonly #api: ApiClient;

  constructor(api: ApiClient = useApiClient()) {
    this.#api = api;
  }

  session(): Promise<SessionInfo> {
    return this.#api.get<SessionInfo>('/auth/session');
  }

  connectUrl(): string {
    // Full navigation — the API sets the OAuth state cookie and redirects.
    return '/api/v1/auth/github/start';
  }

  async disconnect(): Promise<void> {
    await this.#api.delete<{ disconnected: true }>('/github/connection');
  }

  async signOut(): Promise<void> {
    await this.#api.post<{ ok: true }>('/auth/logout');
  }
}

/** Demo-mode auth for tests: a fixed signed-in user with a GitHub connection. */
export class MockAuthRepository implements AuthRepository {
  readonly #info: SessionInfo;

  constructor(
    info: SessionInfo = {
      authenticated: true,
      user: {
        id: 'user-1',
        displayName: 'Sajad',
        avatarUrl: null,
        createdAt: '2026-11-30T10:00:00Z',
        preferences: {
          userId: 'user-1',
          preferredLocale: 'en',
          themePreference: 'system',
          sidebarCollapsed: false,
          docsPanelOpen: true,
          level: 'beginner',
          activeProjectId: null,
        },
      } satisfies SessionUser,
      github: {
        login: 'sajad-dev',
        status: 'active',
        connectedAt: '2026-11-30T10:05:00Z',
        needsReconnect: false,
        githubSettingsUrl: 'https://github.com/settings/connections/applications',
      } satisfies GitHubConnectionInfo,
    },
  ) {
    this.#info = info;
  }

  session(): Promise<SessionInfo> {
    return Promise.resolve(structuredClone(this.#info));
  }

  connectUrl(): string {
    return '/api/v1/auth/github/start';
  }

  disconnect(): Promise<void> {
    this.#info.github = null;
    return Promise.resolve();
  }

  signOut(): Promise<void> {
    this.#info.authenticated = false;
    this.#info.user = null;
    this.#info.github = null;
    return Promise.resolve();
  }
}

/** A signed-out demo state (onboarding UI). */
export function signedOutAuthRepository(): MockAuthRepository {
  return new MockAuthRepository({ authenticated: false, user: null, github: null });
}
