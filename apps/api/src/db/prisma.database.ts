/**
 * Prisma-backed implementation of the Database port. The only file that
 * touches the generated Prisma client (docs/DATABASE.md §3).
 */
import { PrismaPg } from '@prisma/adapter-pg';
import {
  LessonProgressStatus as PrismaProgressStatus,
  PrismaClient,
} from '../generated/prisma/client.js';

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
  UserPreferencesRecord,
  UserRecord,
  UpsertConnectionInput,
  WorkspaceRecord,
} from './database.port.js';

type PrismaLike = InstanceType<typeof PrismaClient>;

function toProject(row: {
  id: string;
  workspaceId: string;
  name: string;
  repoFullName: string;
  repoUrl: string;
  status: ProjectRecord['status'];
  sequenceNo: number;
  createdAt: Date;
  lastSyncedAt: Date | null;
}): ProjectRecord {
  return { ...row };
}

export class PrismaDatabase implements Database {
  async disconnect(): Promise<void> {
    await this.#prisma.$disconnect();
  }

  async pruneExpiredSessions(): Promise<number> {
    const result = await this.#prisma.authSession.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    return result.count;
  }

  readonly #prisma: PrismaLike;

  constructor(connectionString: string) {
    this.#prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.#prisma.user.findUnique({ where: { id } });
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    return this.#prisma.user.create({
      data: { displayName: input.displayName, avatarUrl: input.avatarUrl },
    });
  }

  async updateUser(id: string, input: Partial<CreateUserInput>): Promise<UserRecord> {
    return this.#prisma.user.update({ where: { id }, data: input });
  }

  async getPreferences(userId: string): Promise<UserPreferencesRecord | null> {
    return this.#prisma.userPreferences.findUnique({ where: { userId } });
  }

  async upsertPreferences(
    userId: string,
    input: Partial<Omit<UserPreferencesRecord, 'userId'>>,
  ): Promise<UserPreferencesRecord> {
    return this.#prisma.userPreferences.upsert({
      where: { userId },
      create: { userId, ...input },
      update: input,
    });
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<SessionRecord> {
    return this.#prisma.authSession.create({
      data: {
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      },
    });
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    return this.#prisma.authSession.findUnique({ where: { tokenHash } });
  }

  async touchSession(id: string, lastSeenAt: Date): Promise<void> {
    await this.#prisma.authSession.update({ where: { id }, data: { lastSeenAt } });
  }

  async deleteSession(id: string): Promise<void> {
    await this.#prisma.authSession.delete({ where: { id } });
  }

  async getConnectionByUserId(userId: string): Promise<GitHubConnectionRecord | null> {
    return this.#prisma.gitHubConnection.findUnique({ where: { userId } });
  }

  async getConnectionByGithubUserId(githubUserId: number): Promise<GitHubConnectionRecord | null> {
    return this.#prisma.gitHubConnection.findFirst({ where: { githubUserId } });
  }

  async upsertConnection(
    userId: string,
    input: UpsertConnectionInput,
  ): Promise<GitHubConnectionRecord> {
    return this.#prisma.gitHubConnection.upsert({
      where: { userId },
      create: { userId, ...input },
      update: input,
    });
  }

  async updateConnection(
    userId: string,
    input: Partial<Omit<UpsertConnectionInput, 'githubUserId'>>,
  ): Promise<GitHubConnectionRecord> {
    return this.#prisma.gitHubConnection.update({ where: { userId }, data: input });
  }

  async deleteConnection(userId: string): Promise<void> {
    await this.#prisma.gitHubConnection.delete({ where: { userId } }).catch(() => undefined);
  }

  async getWorkspaceByUserId(userId: string): Promise<WorkspaceRecord | null> {
    return this.#prisma.workspace.findUnique({ where: { userId } });
  }

  async createWorkspace(userId: string, name?: string): Promise<WorkspaceRecord> {
    return this.#prisma.workspace.create({
      data: { userId, ...(name !== undefined ? { name } : {}) },
    });
  }

  async listProjects(
    workspaceId: string,
    opts?: { includeDeleted?: boolean },
  ): Promise<ProjectRecord[]> {
    const rows = await this.#prisma.project.findMany({
      where: { workspaceId, ...(opts?.includeDeleted ? {} : { status: { not: 'deleted' } }) },
      orderBy: { sequenceNo: 'asc' },
    });
    return rows.map(toProject);
  }

  async findProjectForUser(userId: string, projectId: string): Promise<ProjectRecord | null> {
    const row = await this.#prisma.project.findFirst({
      where: { id: projectId, workspace: { userId }, status: { not: 'deleted' } },
    });
    return row === null ? null : toProject(row);
  }

  async findProjectByName(workspaceId: string, name: string): Promise<ProjectRecord | null> {
    const row = await this.#prisma.project.findFirst({ where: { workspaceId, name } });
    return row === null ? null : toProject(row);
  }

  async nextSequenceNo(workspaceId: string): Promise<number> {
    const aggregate = await this.#prisma.project.aggregate({
      where: { workspaceId },
      _max: { sequenceNo: true },
    });
    return (aggregate._max.sequenceNo ?? 0) + 1;
  }

  async createProject(input: CreateProjectInput): Promise<ProjectRecord> {
    const row = await this.#prisma.project.create({
      data: {
        workspaceId: input.workspaceId,
        name: input.name,
        repoFullName: input.repoFullName,
        repoUrl: input.repoUrl,
        sequenceNo: input.sequenceNo,
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
    return toProject(row);
  }

  async updateProject(
    id: string,
    input: Partial<Pick<ProjectRecord, 'status' | 'lastSyncedAt' | 'repoFullName' | 'repoUrl'>>,
  ): Promise<ProjectRecord> {
    const row = await this.#prisma.project.update({ where: { id }, data: input });
    return toProject(row);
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
    const row = await this.#prisma.lessonProgress.upsert({
      where: {
        userId_lessonId_projectId: {
          userId: input.userId,
          lessonId: input.lessonId,
          projectId: input.projectId,
        },
      },
      create: {
        userId: input.userId,
        projectId: input.projectId,
        lessonId: input.lessonId,
        status: toPrismaProgressStatus(input.status),
        completedStepIds: input.completedStepIds,
        completedExerciseIds: input.completedExerciseIds,
      },
      update: {
        status: toPrismaProgressStatus(input.status),
        completedStepIds: input.completedStepIds,
        completedExerciseIds: input.completedExerciseIds,
      },
    });
    return toLessonProgress(row);
  }

  async getLessonProgress(
    userId: string,
    projectId: string,
    lessonId: string,
  ): Promise<LessonProgressRecord | null> {
    const row = await this.#prisma.lessonProgress.findUnique({
      where: { userId_lessonId_projectId: { userId, lessonId, projectId } },
    });
    return row === null ? null : toLessonProgress(row);
  }

  async listLessonProgress(userId: string, projectId?: string): Promise<LessonProgressRecord[]> {
    const rows = await this.#prisma.lessonProgress.findMany({
      where: { userId, ...(projectId !== undefined ? { projectId } : {}) },
    });
    return rows.map(toLessonProgress);
  }

  async getLearningProfile(userId: string): Promise<LearningProfileRecord | null> {
    const row = await this.#prisma.learningProfile.findUnique({ where: { userId } });
    return row === null ? null : toLearningProfile(row);
  }

  async upsertLearningProfile(
    userId: string,
    input: { level: UserLevelRow; currentLessonId?: string | null },
  ): Promise<LearningProfileRecord> {
    const row = await this.#prisma.learningProfile.upsert({
      where: { userId },
      create: {
        userId,
        level: input.level,
        currentLessonId: input.currentLessonId ?? null,
      },
      update: {
        level: input.level,
        ...(input.currentLessonId !== undefined ? { currentLessonId: input.currentLessonId } : {}),
      },
    });
    return toLearningProfile(row);
  }
}

type PrismaLessonProgressRow = {
  id: string;
  userId: string;
  projectId: string;
  lessonId: string;
  status: string;
  completedStepIds: string[];
  completedExerciseIds: string[];
  createdAt: Date;
  updatedAt: Date;
};

type PrismaLearningProfileRow = {
  id: string;
  userId: string;
  level: string;
  currentLessonId: string | null;
  updatedAt: Date;
};

function toPrismaProgressStatus(status: LessonProgressRowStatus): PrismaProgressStatus {
  return status === 'not-started'
    ? PrismaProgressStatus.not_started
    : status === 'in-progress'
      ? PrismaProgressStatus.in_progress
      : PrismaProgressStatus.completed;
}

function fromPrismaProgressStatus(status: string): LessonProgressRowStatus {
  return status.replace('_', '-') as LessonProgressRowStatus;
}

function toLessonProgress(row: PrismaLessonProgressRow): LessonProgressRecord {
  return {
    id: row.id,
    userId: row.userId,
    projectId: row.projectId,
    lessonId: row.lessonId,
    status: fromPrismaProgressStatus(row.status),
    completedStepIds: row.completedStepIds,
    completedExerciseIds: row.completedExerciseIds,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toLearningProfile(row: PrismaLearningProfileRow): LearningProfileRecord {
  return {
    id: row.id,
    userId: row.userId,
    level: row.level as UserLevelRow,
    currentLessonId: row.currentLessonId,
    updatedAt: row.updatedAt,
  };
}
