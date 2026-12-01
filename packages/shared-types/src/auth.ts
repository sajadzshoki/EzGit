/**
 * Authentication, session, and GitHub-connection API contracts (Phase 2).
 *
 * Identity model (docs/GITHUB-INTEGRATION.md §2):
 * - EZgit user identity is distinct from GitHub authorization. A session
 *   identifies the EZgit user; the GitHub connection authorizes repository
 *   operations and can expire/be revoked independently.
 * - Tokens are NEVER part of any type here (docs/SECURITY.md §2).
 */

import type { Id, Project } from './domain.js';
import type { UserPreferences } from './learning.js';

export type { UserPreferences };

/** SHA-256-hashed server-side session record. Raw token lives only in the
 *  httpOnly cookie and is never persisted or returned. */
export interface AuthSession {
  id: Id;
  userId: Id;
  /** Hex-encoded SHA-256 of the cookie token — useless if leaked. */
  tokenHash: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

/** What the frontend needs to render account + connection state. */
export interface GitHubConnectionInfo {
  /** GitHub handle, e.g. `octocat`. */
  login: string;
  status: 'active' | 'revoked' | 'error';
  connectedAt: string;
  /** True when the stored authorization can no longer call the GitHub API. */
  needsReconnect: boolean;
  /** Direct link to the user's GitHub settings for manual recovery flows. */
  githubSettingsUrl: string;
}

/** `GET /api/v1/auth/session` — always 200; `user: null` means signed out. */
export interface SessionInfo {
  authenticated: boolean;
  user: SessionUser | null;
  github: GitHubConnectionInfo | null;
}

/** Authenticated user view: identity + preferences (denormalized DTO). */
export interface SessionUser {
  id: Id;
  displayName: string;
  avatarUrl: string | null;
  preferences: UserPreferences;
  createdAt: string;
}

/** `POST /api/v1/projects` result. `notice` surfaces non-fatal policy
 *  outcomes (e.g. skipped name collision — docs/DATABASE.md §4). */
export interface ProjectCreateResult {
  project: Project;
  notice: ProjectCreateNotice | null;
}

export type ProjectCreateNotice = 'name_skipped';

/** `GET /api/v1/projects/:id/status` — live repository status from GitHub. */
export interface ProjectRepositoryStatus {
  projectId: Id;
  /** False when the repository was deleted or renamed on GitHub directly. */
  repoExists: boolean;
  repoFullName: string;
  /** Whether the current authorization may delete the repository. */
  canDelete: boolean;
  /** Whether the current authorization may push (contents:write). */
  canPush: boolean;
  githubUrl: string;
}
