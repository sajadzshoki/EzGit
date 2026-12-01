/**
 * Authentication service (Phase 2).
 *
 * Identity model (docs/GITHUB-INTEGRATION.md §2): GitHub OAuth establishes
 * BOTH the EZgit identity (first sign-in) and the GitHub authorization, but
 * they are stored and lifecycle-managed separately. The EZgit session does
 * not depend on the GitHub token staying valid — an expired authorization
 * degrades GitHub features (reconnect flow) without signing the user out.
 */
import { AppError, type SessionInfo, type SessionUser } from '@ezgit/shared-types';

import type { Env } from '../config/env.js';
import type {
  Database,
  GitHubConnectionRecord,
  SessionRecord,
  UserRecord,
} from '../db/database.port.js';
import type { GitHubClient } from '../github/github.client.js';
import { TokenVault } from '../github/token-vault.js';
import type { SessionService } from './session.service.js';

export interface SignedIn {
  user: UserRecord;
  sessionToken: string;
}

export class AuthService {
  readonly #env: Env;
  readonly #db: Database;
  readonly #github: GitHubClient;
  readonly #vault: TokenVault;
  readonly #sessions: SessionService;

  constructor(
    env: Env,
    db: Database,
    github: GitHubClient,
    vault: TokenVault,
    sessions: SessionService,
  ) {
    this.#env = env;
    this.#db = db;
    this.#github = github;
    this.#vault = vault;
    this.#sessions = sessions;
  }

  /** OAuth redirect target (phase docs §Authorization flows). */
  callbackUrl(): string {
    return `${this.#env.API_PUBLIC_URL}/api/v1/auth/github/callback`;
  }

  buildAuthorizeUrl(state: string): string {
    return this.#github.authorizeUrl(state, this.callbackUrl());
  }

  /**
   * Handles the GitHub OAuth callback: validates the code exchange, links or
   * creates the EZgit user, stores the (sealed) authorization, and opens a
   * fresh EZgit session.
   */
  async handleOAuthCallback(code: string): Promise<SignedIn> {
    const token = await this.#github.exchangeCode(code, this.callbackUrl());
    const githubUser = await this.#github.getAuthenticatedUser(token.accessToken);

    // One GitHub account maps to one EZgit user (repeat sign-in reuses it).
    const existing = await this.#db.getConnectionByGithubUserId(githubUser.id);
    let user: UserRecord;
    if (existing !== null) {
      user = (await this.#db.findUserById(existing.userId))!;
    } else {
      user = await this.#db.createUser({
        displayName: githubUser.name ?? githubUser.login,
        avatarUrl: githubUser.avatarUrl,
      });
      await this.#db.createWorkspace(user.id);
      await this.#db.upsertPreferences(user.id, {});
    }

    await this.#db.upsertConnection(user.id, {
      githubUserId: githubUser.id,
      githubLogin: githubUser.login,
      installationId: null,
      status: 'active',
      encryptedAccessToken: this.#vault.seal(token.accessToken),
      tokenExpiresAt:
        token.expiresInSeconds === null
          ? null
          : new Date(Date.now() + token.expiresInSeconds * 1000),
    });

    const { token: sessionToken } = await this.#sessions.create(user.id);
    return { user, sessionToken };
  }

  /**
   * DEV/TEST ONLY sign-in without GitHub (gated at the controller). Creates a
   * bare EZgit identity so the UI's signed-in-but-disconnected state can be
   * exercised locally.
   */
  async devSignIn(displayName: string): Promise<SignedIn> {
    const user = await this.#db.createUser({ displayName, avatarUrl: null });
    await this.#db.createWorkspace(user.id);
    await this.#db.upsertPreferences(user.id, {});
    const { token: sessionToken } = await this.#sessions.create(user.id);
    return { user, sessionToken };
  }

  async signOut(session: SessionRecord): Promise<void> {
    await this.#sessions.destroy(session.id);
  }

  async sessionInfo(session: SessionRecord): Promise<SessionInfo> {
    const user = await this.#db.findUserById(session.userId);
    if (user === null) {
      return { authenticated: false, user: null, github: null };
    }
    const connection = await this.#db.getConnectionByUserId(user.id);
    return {
      authenticated: true,
      user: await this.#toSessionUser(user),
      github: connection === null ? null : this.#connectionInfo(connection),
    };
  }

  async #toSessionUser(user: UserRecord): Promise<SessionUser> {
    const preferences =
      (await this.#db.getPreferences(user.id)) ?? (await this.#db.upsertPreferences(user.id, {}));
    return {
      id: user.id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt.toISOString(),
      preferences,
    };
  }

  #connectionInfo(connection: GitHubConnectionRecord) {
    const expired =
      connection.tokenExpiresAt !== null && connection.tokenExpiresAt.getTime() <= Date.now();
    return {
      login: connection.githubLogin,
      status: connection.status,
      connectedAt: connection.connectedAt.toISOString(),
      needsReconnect: connection.status !== 'active' || expired,
      githubSettingsUrl: `${this.#env.GITHUB_WEB_URL}/settings/connections/applications`,
    };
  }

  /** Resolves the sealed GitHub token for repo operations or throws. */
  async githubToken(userId: string): Promise<string> {
    const connection = await this.#db.getConnectionByUserId(userId);
    if (connection === null) {
      throw new AppError('GITHUB_NOT_CONNECTED', { message: 'GitHub is not connected' });
    }
    const expired =
      connection.tokenExpiresAt !== null && connection.tokenExpiresAt.getTime() <= Date.now();
    if (connection.status !== 'active' || expired || connection.encryptedAccessToken === null) {
      throw new AppError('GITHUB_NOT_CONNECTED', {
        message: 'GitHub authorization needs reconnect',
        details: { needsReconnect: true },
      });
    }
    return this.#vault.open(connection.encryptedAccessToken);
  }
}

export const AUTH_SERVICE = Symbol('AUTH_SERVICE');
