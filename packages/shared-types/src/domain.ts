/**
 * Core platform domain types.
 *
 * Data ownership: these records are persisted by the API (PostgreSQL via
 * Prisma — see docs/DATABASE.md). Tutorial repository *content* is owned by
 * GitHub; execution state is owned by the execution worker.
 */

import type { Locale, ThemePreference, UserLevel } from './platform.js';

/** Opaque identifier (UUID v4 at the database layer). */
export type Id = string;

export interface User {
  id: Id;
  /** Public display name shown in the sidebar and account menu. */
  displayName: string;
  /** Self-declared skill level chosen during onboarding. */
  level: UserLevel;
  preferredLocale: Locale;
  themePreference: ThemePreference;
  createdAt: string;
  updatedAt: string;
}

/**
 * GitHub authorization metadata linked to a user.
 *
 * Tokens are NEVER part of this type — they live only in server-side secret
 * storage (docs/SECURITY.md). The auth model (GitHub App installation vs
 * user authorization) is an open decision tracked in docs/ROADMAP.md.
 */
export interface GitHubConnection {
  id: Id;
  userId: Id;
  /** GitHub's numeric account id. */
  githubUserId: number;
  /** GitHub login (handle). */
  githubLogin: string;
  /** GitHub App installation id, when the App model is used. */
  installationId: number | null;
  status: 'active' | 'revoked' | 'error';
  connectedAt: string;
}

/**
 * A user's learning workspace. MVP: exactly one default workspace per user
 * (see docs/PRD.md); multiple workspaces are a post-MVP extension point.
 */
export interface Workspace {
  id: Id;
  userId: Id;
  name: string;
  createdAt: string;
}

/**
 * A project maps 1:1 to a GitHub tutorial repository (`tutorial-1`, …).
 *
 * Naming rules (docs/PRD.md §Projects):
 * - The backend owns sequence generation; the frontend never computes names.
 * - Deletion never renumbers remaining projects.
 */
export interface Project {
  id: Id;
  workspaceId: Id;
  /** Repository name on GitHub, e.g. `tutorial-2`. */
  name: string;
  /** `owner/name` of the backing GitHub repository. */
  repoFullName: string;
  repoUrl: string;
  status: 'active' | 'deleted' | 'error';
  /** Monotonic per workspace — deletions never renumber (DATABASE.md §4). */
  sequenceNo: number;
  createdAt: string;
  lastSyncedAt: string | null;
}

/** Summary shown in the sidebar project list. */
export interface ProjectSummary {
  id: Id;
  name: string;
  status: Project['status'];
  isActive: boolean;
}
