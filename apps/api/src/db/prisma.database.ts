/**
 * Prisma-backed implementation of the Database port. The only file that
 * touches the generated Prisma client (docs/DATABASE.md §3).
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

import type {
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
      where: { id: projectId, workspace: { userId } },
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
}
