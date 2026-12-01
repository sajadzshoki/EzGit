import { describe, expect, it } from 'vitest';

import type { SessionInfo } from '@ezgit/shared-types';

import type { AuthRepository } from '~/repositories/auth.repository';
import { MockAuthRepository, signedOutAuthRepository } from '~/repositories/auth.repository';
import { createAuthStore } from './auth.store';

function repo(
  overrides: Partial<AuthRepository> = {},
  base = new MockAuthRepository(),
): AuthRepository {
  return {
    session: overrides.session ?? (() => base.session()),
    connectUrl: overrides.connectUrl ?? (() => base.connectUrl()),
    disconnect: overrides.disconnect ?? (() => base.disconnect()),
    signOut: overrides.signOut ?? (() => base.signOut()),
  };
}

describe('auth store', () => {
  it('loads a signed-in session with a healthy GitHub connection', async () => {
    const store = createAuthStore(new MockAuthRepository());
    await store.load();

    expect(store.state.status).toBe('ready');
    expect(store.state.signedIn).toBe(true);
    expect(store.state.user?.displayName).toBe('Sajad');
    expect(store.state.github).toMatchObject({ login: 'sajad-dev', needsReconnect: false });
  });

  it('loads a signed-out session for the onboarding state', async () => {
    const store = createAuthStore(signedOutAuthRepository());
    await store.load();

    expect(store.state.signedIn).toBe(false);
    expect(store.state.user).toBeNull();
    expect(store.state.github).toBeNull();
  });

  it('reports needsReconnect without dropping the session (identity ≠ authorization)', async () => {
    const info: SessionInfo = {
      authenticated: true,
      user: {
        id: 'user-1',
        displayName: 'Octo Fan',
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
      },
      github: {
        login: 'octocat',
        status: 'revoked',
        connectedAt: '2026-11-30T10:00:00Z',
        needsReconnect: true,
        githubSettingsUrl: 'https://github.com/settings/connections/applications',
      },
    };
    const store = createAuthStore(new MockAuthRepository(info));
    await store.load();

    expect(store.state.signedIn).toBe(true);
    expect(store.state.github?.needsReconnect).toBe(true);
  });

  it('navigates to the authorization URL on connect', () => {
    const navigated: string[] = [];
    const store = createAuthStore(new MockAuthRepository(), (url) => navigated.push(url));
    store.connect();
    expect(navigated).toEqual(['/api/v1/auth/github/start']);
  });

  it('disconnects GitHub while keeping the EZgit session', async () => {
    const store = createAuthStore(new MockAuthRepository());
    await store.load();

    expect(await store.disconnect()).toBe(true);
    expect(store.state.github).toBeNull();
    expect(store.state.signedIn).toBe(true);
  });

  it('signs out fully', async () => {
    const store = createAuthStore(new MockAuthRepository());
    await store.load();

    await store.signOut();
    expect(store.state.signedIn).toBe(false);
    expect(store.state.user).toBeNull();
    expect(store.state.github).toBeNull();
  });

  it('consumes OAuth callback params into notices', () => {
    const store = createAuthStore(new MockAuthRepository());
    store.consumeCallbackParams('?auth=connected');
    expect(store.state.callbackNotice).toBe('connected');

    store.consumeCallbackParams('?auth_error=state');
    expect(store.state.callbackNotice).toBe('state');

    store.clearNotice();
    expect(store.state.callbackNotice).toBeNull();
  });

  it('reports load failures as an error state', async () => {
    const failing = repo({
      session: () => Promise.reject(new Error('offline')),
    });
    const store = createAuthStore(failing);
    await store.load();
    expect(store.state.status).toBe('error');
  });
});
