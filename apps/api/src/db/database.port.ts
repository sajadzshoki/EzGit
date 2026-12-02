/**
 * Database port — services depend on this interface, never on Prisma types.
 * Tests replace it with in-memory fakes; `PrismaDatabase` is the production
 * implementation (docs/DATABASE.md).
 */
import type { UserPreferences } from '@ezgit/shared-types';

/** Database-level project state (DB enum `ProjectStatus`). */
export type ProjectRowStatus = 'active' | 'deleted' | 'error';

/** Database-level GitHub connection state (DB enum `GitHubConnectionStatus`). */
export type GitHubConnectionRowStatus = 'active' | 'revoked' | 'error';

export interface UserRecord {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Persisted preferences row — identical to the shared API contract. */
export type UserPreferencesRecord = UserPreferences;

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

export interface GitHubConnectionRecord {
  id: string;
  userId: string;
  githubUserId: number;
  githubLogin: string;
  installationId: number | null;
  status: GitHubConnectionRowStatus;
  encryptedAccessToken: string | null;
  tokenExpiresAt: Date | null;
  connectedAt: Date;
  updatedAt: Date;
}

export interface WorkspaceRecord {
  id: string;
  userId: string;
  name: string;
  createdAt: Date;
}

export interface ProjectRecord {
  id: string;
  workspaceId: string;
  name: string;
  repoFullName: string;
  repoUrl: string;
  status: ProjectRowStatus;
  sequenceNo: number;
  createdAt: Date;
  lastSyncedAt: Date | null;
}

export interface CreateUserInput {
  displayName: string;
  avatarUrl: string | null;
}

export interface UpsertConnectionInput {
  githubUserId: number;
  githubLogin: string;
  installationId: number | null;
  status: GitHubConnectionRowStatus;
  encryptedAccessToken: string | null;
  tokenExpiresAt: Date | null;
}

export interface CreateProjectInput {
  workspaceId: string;
  name: string;
  repoFullName: string;
  repoUrl: string;
  sequenceNo: number;
  status?: ProjectRowStatus;
}

export type UpdatePreferencesInput = Partial<Omit<UserPreferencesRecord, 'userId'>>;

/** Database-level lesson progress status (DB enum `LessonProgressStatus`). */
export type LessonProgressRowStatus = 'not-started' | 'in-progress' | 'completed';

/** Database-level user level (DB enum `UserLevel`). */
export type UserLevelRow = 'beginner' | 'intermediate' | 'advanced';

export interface LessonProgressRecord {
  id: string;
  userId: string;
  projectId: string;
  lessonId: string;
  status: LessonProgressRowStatus;
  completedStepIds: string[];
  completedExerciseIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface LearningProfileRecord {
  id: string;
  userId: string;
  level: UserLevelRow;
  currentLessonId: string | null;
  updatedAt: Date;
}

export interface Database {
  /** Graceful shutdown hook — release connections. */
  disconnect(): Promise<void>;
  /** Housekeeping: delete expired auth sessions; returns rows removed. */
  pruneExpiredSessions(): Promise<number>;

  // Users
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: CreateUserInput): Promise<UserRecord>;
  updateUser(id: string, input: Partial<CreateUserInput>): Promise<UserRecord>;

  // Preferences
  getPreferences(userId: string): Promise<UserPreferencesRecord | null>;
  upsertPreferences(userId: string, input: UpdatePreferencesInput): Promise<UserPreferencesRecord>;

  // Sessions
  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<SessionRecord>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  touchSession(id: string, lastSeenAt: Date): Promise<void>;
  deleteSession(id: string): Promise<void>;

  // GitHub connection
  getConnectionByUserId(userId: string): Promise<GitHubConnectionRecord | null>;
  getConnectionByGithubUserId(githubUserId: number): Promise<GitHubConnectionRecord | null>;
  upsertConnection(userId: string, input: UpsertConnectionInput): Promise<GitHubConnectionRecord>;
  updateConnection(
    userId: string,
    input: Partial<Omit<UpsertConnectionInput, 'githubUserId'>>,
  ): Promise<GitHubConnectionRecord>;
  deleteConnection(userId: string): Promise<void>;

  // Workspace
  getWorkspaceByUserId(userId: string): Promise<WorkspaceRecord | null>;
  createWorkspace(userId: string, name?: string): Promise<WorkspaceRecord>;

  // Learning progress (Phase 4 — docs/DATABASE.md §6)
  /** Idempotent upsert keyed (userId, lessonId, projectId). */
  upsertLessonProgress(input: {
    userId: string;
    projectId: string;
    lessonId: string;
    status: LessonProgressRowStatus;
    completedStepIds: string[];
    completedExerciseIds: string[];
  }): Promise<LessonProgressRecord>;
  getLessonProgress(
    userId: string,
    projectId: string,
    lessonId: string,
  ): Promise<LessonProgressRecord | null>;
  listLessonProgress(userId: string, projectId?: string): Promise<LessonProgressRecord[]>;

  // Learning profile (level onboarding + resume)
  getLearningProfile(userId: string): Promise<LearningProfileRecord | null>;
  upsertLearningProfile(
    userId: string,
    input: { level: UserLevelRow; currentLessonId?: string | null },
  ): Promise<LearningProfileRecord>;

  // Projects
  listProjects(workspaceId: string, opts?: { includeDeleted?: boolean }): Promise<ProjectRecord[]>;
  /** Ownership-safe lookup: joins through workspace → user. */
  findProjectForUser(userId: string, projectId: string): Promise<ProjectRecord | null>;
  findProjectByName(workspaceId: string, name: string): Promise<ProjectRecord | null>;
  /** Next sequence number: max(sequenceNo)+1 over ALL rows incl. tombstones. */
  nextSequenceNo(workspaceId: string): Promise<number>;
  createProject(input: CreateProjectInput): Promise<ProjectRecord>;
  updateProject(
    id: string,
    input: Partial<Pick<ProjectRecord, 'status' | 'lastSyncedAt' | 'repoFullName' | 'repoUrl'>>,
  ): Promise<ProjectRecord>;
}

/** DI token for the database port (explicit tokens — no decorator metadata). */
export const DATABASE = Symbol('DATABASE');
