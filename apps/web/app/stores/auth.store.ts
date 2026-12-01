/**
 * Auth store — EZgit session + GitHub connection state
 * (docs/GITHUB-INTEGRATION.md §2). Identity and GitHub authorization are
 * tracked separately: a session can be live while the GitHub connection needs
 * reconnecting.
 */

import { reactive, readonly } from 'vue';

import type { GitHubConnectionInfo, SessionUser } from '@ezgit/shared-types';

import type { AuthRepository } from '~/repositories/auth.repository';
import { ApiAuthRepository } from '~/repositories/auth.repository';

export interface AuthState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  signedIn: boolean;
  user: SessionUser | null;
  github: GitHubConnectionInfo | null;
  /** Notice from an OAuth round-trip (`connected`) or failure code. */
  callbackNotice: 'connected' | 'state' | 'github' | null;
  busy: boolean;
}

export interface AuthStore {
  state: ReturnType<typeof readonly<AuthState>>;
  load(): Promise<void>;
  /** Navigate the browser to the GitHub authorization flow. */
  connect(): void;
  disconnect(): Promise<boolean>;
  signOut(): Promise<void>;
  /** Consume `?auth=` / `?auth_error=` query params after the OAuth redirect. */
  consumeCallbackParams(search: string): void;
  clearNotice(): void;
}

export function createAuthStore(
  repository: AuthRepository = new ApiAuthRepository(),
  navigate: (url: string) => void = (url) => {
    window.location.assign(url);
  },
): AuthStore {
  const state = reactive<AuthState>({
    status: 'idle',
    signedIn: false,
    user: null,
    github: null,
    callbackNotice: null,
    busy: false,
  });

  return {
    state: readonly(state),

    async load() {
      state.status = 'loading';
      try {
        const info = await repository.session();
        state.signedIn = info.authenticated;
        state.user = info.user;
        state.github = info.github;
        state.status = 'ready';
      } catch {
        state.status = 'error';
      }
    },

    connect() {
      navigate(repository.connectUrl());
    },

    async disconnect() {
      state.busy = true;
      try {
        await repository.disconnect();
        state.github = null;
        return true;
      } catch {
        return false;
      } finally {
        state.busy = false;
      }
    },

    async signOut() {
      state.busy = true;
      try {
        await repository.signOut();
        state.signedIn = false;
        state.user = null;
        state.github = null;
      } finally {
        state.busy = false;
      }
    },

    consumeCallbackParams(search: string) {
      const params = new URLSearchParams(search);
      const auth = params.get('auth');
      const authError = params.get('auth_error');
      if (auth === 'connected') state.callbackNotice = 'connected';
      else if (authError === 'state' || authError === 'github') {
        state.callbackNotice = authError;
      }
    },

    clearNotice() {
      state.callbackNotice = null;
    },
  };
}

let singleton: AuthStore | null = null;

export function useAuthStore(): AuthStore {
  singleton ??= createAuthStore();
  return singleton;
}

/** Test hook: drops the singleton so the next use creates a fresh store. */
export function resetAuthStore(): void {
  singleton = null;
}

/** Test hook: installs a store instance (mock repositories) for component tests. */
export function setAuthStoreForTests(store: AuthStore | null): void {
  singleton = store;
}
