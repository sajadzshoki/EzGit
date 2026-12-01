/**
 * GitHub connection lifecycle (docs/GITHUB-INTEGRATION.md §2): connected
 * account info, disconnect (token revocation + row removal), and reconnect
 * detection. Actual HTTP stays in GitHubClient.
 */
import type { GitHubConnectionInfo } from '@ezgit/shared-types';

import type { Env } from '../config/env.js';
import type { Database, GitHubConnectionRecord } from '../db/database.port.js';
import type { AuthService } from '../auth/auth.service.js';
import type { GitHubClient } from './github.client.js';

export class GitHubService {
  readonly #env: Env;
  readonly #db: Database;
  readonly #github: GitHubClient;
  readonly #auth: AuthService;

  constructor(env: Env, db: Database, github: GitHubClient, auth: AuthService) {
    this.#env = env;
    this.#db = db;
    this.#github = github;
    this.#auth = auth;
  }

  async getConnectionInfo(userId: string): Promise<GitHubConnectionInfo | null> {
    const connection = await this.#db.getConnectionByUserId(userId);
    return connection === null ? null : toInfo(connection, this.#env.GITHUB_WEB_URL);
  }

  /**
   * Disconnects GitHub from the EZgit account: best-effort token revocation at
   * GitHub, then local removal. The EZgit session survives (identity is
   * separate — §2).
   */
  async disconnect(userId: string): Promise<void> {
    const connection = await this.#db.getConnectionByUserId(userId);
    if (connection === null) return;
    if (connection.encryptedAccessToken !== null) {
      try {
        const token = await this.#auth.githubToken(userId);
        await this.#github.revokeToken(token);
      } catch {
        // Revocation is best-effort; local removal always proceeds.
      }
    }
    await this.#db.deleteConnection(userId);
  }

  /**
   * Used before repo operations: refreshes connection health by probing the
   * API when we have a token; marks `needsReconnect` on auth failures.
   */
  async ensureUsableConnection(userId: string): Promise<void> {
    const token = await this.#auth.githubToken(userId);
    try {
      await this.#github.getAuthenticatedUser(token);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'GITHUB_PERMISSION_DENIED') {
        await this.#db.updateConnection(userId, { status: 'error' });
      }
      throw error;
    }
  }
}

function toInfo(connection: GitHubConnectionRecord, webUrl: string): GitHubConnectionInfo {
  const expired =
    connection.tokenExpiresAt !== null && connection.tokenExpiresAt.getTime() <= Date.now();
  return {
    login: connection.githubLogin,
    status: connection.status,
    connectedAt: connection.connectedAt.toISOString(),
    needsReconnect: connection.status !== 'active' || expired,
    githubSettingsUrl: `${webUrl}/settings/connections/applications`,
  };
}

export const GITHUB_SERVICE = Symbol('GITHUB_SERVICE');
