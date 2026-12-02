/**
 * In-memory Database port fake for tests (docs/DEVELOPMENT-GUIDELINES.md §8:
 * no network, no real database). Deterministic UUID-ish ids are minted per
 * fake instance.
 */
import type {
  LearningProfileRecord,
  LessonProgressRecord,
  LessonProgressRowStatus,
  UserLevelRow,
  CreateProjectInput,
  CreateUserInput,
  Database,
  GitHubConnectionRecord,
  ProjectRecord,
  SessionRecord,
  UpdatePreferencesInput,
  UserPreferencesRecord,
  UserRecord,
  UpsertConnectionInput,
  WorkspaceRecord,
} from '../db/database.port.js';

export class FakeDatabase implements Database {
  async disconnect(): Promise<void> {
    /* no-op */
  }

  async pruneExpiredSessions(): Promise<number> {
    let removed = 0;
    for (const [id, session] of this.sessions) {
      if (session.expiresAt.getTime() <= Date.now()) {
        this.sessions.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  lessonProgress = new Map<string, LessonProgressRecord>();
  learningProfiles = new Map<string, LearningProfileRecord>();
  users = new Map<string, UserRecord>();
  preferences = new Map<string, UserPreferencesRecord>();
  sessions = new Map<string, SessionRecord>();
  connections = new Map<string, GitHubConnectionRecord>();
  workspaces = new Map<string, WorkspaceRecord>();
  projects = new Map<string, ProjectRecord>();

  #counter = 0;

  #id(prefix: string): string {
    this.#counter += 1;
    return `${prefix}-${this.#counter}`;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const now = new Date();
    const user: UserRecord = {
      id: this.#id('user'),
      displayName: input.displayName,
      avatarUrl: input.avatarUrl,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }

  async updateUser(id: string, input: Partial<CreateUserInput>): Promise<UserRecord> {
    const user = this.users.get(id);
    if (user === undefined) throw new Error('user not found');
    const updated: UserRecord = {
      ...user,
      ...input,
      updatedAt: new Date(),
    };
    this.users.set(id, updated);
    return updated;
  }

  async getPreferences(userId: string): Promise<UserPreferencesRecord | null> {
    return this.preferences.get(userId) ?? null;
  }

  async upsertPreferences(
    userId: string,
    input: UpdatePreferencesInput,
  ): Promise<UserPreferencesRecord> {
    const existing = this.preferences.get(userId);
    const record: UserPreferencesRecord = {
      userId,
      preferredLocale: input.preferredLocale ?? existing?.preferredLocale ?? 'en',
      themePreference: input.themePreference ?? existing?.themePreference ?? 'system',
      sidebarCollapsed: input.sidebarCollapsed ?? existing?.sidebarCollapsed ?? false,
      docsPanelOpen: input.docsPanelOpen ?? existing?.docsPanelOpen ?? true,
      level: input.level ?? existing?.level ?? 'beginner',
      activeProjectId:
        input.activeProjectId !== undefined
          ? input.activeProjectId
          : (existing?.activeProjectId ?? null),
    };
    this.preferences.set(userId, record);
    return record;
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<SessionRecord> {
    const now = new Date();
    const session: SessionRecord = {
      id: this.#id('session'),
      userId: input.userId,
      tokenHash: input.tokenHash,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: input.expiresAt,
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    for (const session of this.sessions.values()) {
      if (session.tokenHash === tokenHash) return session;
    }
    return null;
  }

  async touchSession(id: string, lastSeenAt: Date): Promise<void> {
    const session = this.sessions.get(id);
    if (session !== undefined) session.lastSeenAt = lastSeenAt;
  }

  async deleteSession(id: string): Promise<void> {
    this.sessions.delete(id);
  }

  async getConnectionByUserId(userId: string): Promise<GitHubConnectionRecord | null> {
    return this.connections.get(userId) ?? null;
  }

  async getConnectionByGithubUserId(githubUserId: number): Promise<GitHubConnectionRecord | null> {
    for (const connection of this.connections.values()) {
      if (connection.githubUserId === githubUserId) return connection;
    }
    return null;
  }

  async upsertConnection(
    userId: string,
    input: UpsertConnectionInput,
  ): Promise<GitHubConnectionRecord> {
    const existing = this.connections.get(userId);
    const record: GitHubConnectionRecord = {
      id: existing?.id ?? this.#id('connection'),
      userId,
      ...input,
      connectedAt: existing?.connectedAt ?? new Date(),
      updatedAt: new Date(),
    };
    this.connections.set(userId, record);
    return record;
  }

  async updateConnection(
    userId: string,
    input: Partial<Omit<UpsertConnectionInput, 'githubUserId'>>,
  ): Promise<GitHubConnectionRecord> {
    const existing = this.connections.get(userId);
    if (existing === undefined) throw new Error('connection not found');
    const record: GitHubConnectionRecord = { ...existing, ...input, updatedAt: new Date() };
    this.connections.set(userId, record);
    return record;
  }

  async deleteConnection(userId: string): Promise<void> {
    this.connections.delete(userId);
  }

  async getWorkspaceByUserId(userId: string): Promise<WorkspaceRecord | null> {
    for (const workspace of this.workspaces.values()) {
      if (workspace.userId === userId) return workspace;
    }
    return null;
  }

  async createWorkspace(userId: string, name?: string): Promise<WorkspaceRecord> {
    const workspace: WorkspaceRecord = {
      id: this.#id('workspace'),
      userId,
      name: name ?? 'My workspace',
      createdAt: new Date(),
    };
    this.workspaces.set(workspace.id, workspace);
    return workspace;
  }

  // ── Learning progress (Phase 4) ──────────────────────────────────────

  async upsertLessonProgress(input: {
    userId: string;
    projectId: string;
    lessonId: string;
    status: LessonProgressRowStatus;
    completedStepIds: string[];
    completedExerciseIds: string[];
  }): Promise<LessonProgressRecord> {
    const key = `${input.userId}:${input.lessonId}:${input.projectId}`;
    const existing = this.lessonProgress.get(key);
    const now = new Date();
    const record: LessonProgressRecord = {
      id: existing?.id ?? this.#id('lprg'),
      userId: input.userId,
      projectId: input.projectId,
      lessonId: input.lessonId,
      status: input.status,
      completedStepIds: [...input.completedStepIds],
      completedExerciseIds: [...input.completedExerciseIds],
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.lessonProgress.set(key, record);
    return record;
  }

  async getLessonProgress(
    userId: string,
    projectId: string,
    lessonId: string,
  ): Promise<LessonProgressRecord | null> {
    return this.lessonProgress.get(`${userId}:${lessonId}:${projectId}`) ?? null;
  }

  async listLessonProgress(userId: string, projectId?: string): Promise<LessonProgressRecord[]> {
    return [...this.lessonProgress.values()].filter(
      (row) => row.userId === userId && (projectId === undefined || row.projectId === projectId),
    );
  }

  async getLearningProfile(userId: string): Promise<LearningProfileRecord | null> {
    return this.learningProfiles.get(userId) ?? null;
  }

  async upsertLearningProfile(
    userId: string,
    input: { level: UserLevelRow; currentLessonId?: string | null },
  ): Promise<LearningProfileRecord> {
    const existing = this.learningProfiles.get(userId);
    const record: LearningProfileRecord = {
      id: existing?.id ?? this.#id('lprf'),
      userId,
      level: input.level,
      currentLessonId:
        input.currentLessonId !== undefined
          ? input.currentLessonId
          : (existing?.currentLessonId ?? null),
      updatedAt: new Date(),
    };
    this.learningProfiles.set(userId, record);
    return record;
  }

  async listProjects(
    workspaceId: string,
    opts?: { includeDeleted?: boolean },
  ): Promise<ProjectRecord[]> {
    return [...this.projects.values()]
      .filter(
        (project) =>
          project.workspaceId === workspaceId &&
          (opts?.includeDeleted === true || project.status !== 'deleted'),
      )
      .sort((a, b) => a.sequenceNo - b.sequenceNo);
  }

  async findProjectForUser(userId: string, projectId: string): Promise<ProjectRecord | null> {
    const project = this.projects.get(projectId);
    if (project === undefined || project.status === 'deleted') return null;
    const workspace = this.workspaces.get(project.workspaceId);
    return workspace?.userId === userId ? project : null;
  }

  async findProjectByName(workspaceId: string, name: string): Promise<ProjectRecord | null> {
    for (const project of this.projects.values()) {
      if (project.workspaceId === workspaceId && project.name === name) return project;
    }
    return null;
  }

  async nextSequenceNo(workspaceId: string): Promise<number> {
    let max = 0;
    for (const project of this.projects.values()) {
      if (project.workspaceId === workspaceId && project.sequenceNo > max) {
        max = project.sequenceNo;
      }
    }
    return max + 1;
  }

  async createProject(input: CreateProjectInput): Promise<ProjectRecord> {
    const project: ProjectRecord = {
      id: this.#id('project'),
      workspaceId: input.workspaceId,
      name: input.name,
      repoFullName: input.repoFullName,
      repoUrl: input.repoUrl,
      status: input.status ?? 'active',
      sequenceNo: input.sequenceNo,
      createdAt: new Date(),
      lastSyncedAt: null,
    };
    this.projects.set(project.id, project);
    return project;
  }

  async updateProject(
    id: string,
    input: Partial<Pick<ProjectRecord, 'status' | 'lastSyncedAt' | 'repoFullName' | 'repoUrl'>>,
  ): Promise<ProjectRecord> {
    const project = this.projects.get(id);
    if (project === undefined) throw new Error('project not found');
    const updated: ProjectRecord = { ...project, ...input };
    this.projects.set(id, updated);
    return updated;
  }
}
