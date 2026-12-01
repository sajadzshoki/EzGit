/**
 * Repository/project management (Phase 2 requirement §4, §5).
 *
 * Sequence rules (docs/DATABASE.md §4):
 * - The backend owns `tutorial-N` numbering: next = max(sequenceNo)+1,
 *   computed per workspace, counted over ALL rows (tombstones included), so a
 *   number is NEVER reused after deletion.
 * - GitHub-side name collisions (repo exists but no Project row) consume the
 *   number via a soft-deleted tombstone and the sequence advances with a
 *   `name_skipped` notice.
 * - Deletion requires GitHub `admin` permission; otherwise the API returns
 *   GITHUB_PERMISSION_DENIED with a GitHub fallback link — the UI shows
 *   instructions instead of failing silently (never a silent delete).
 */
import {
  AppError,
  type Project,
  type ProjectCreateNotice,
  type ProjectCreateResult,
  type ProjectRepositoryStatus,
} from '@ezgit/shared-types';

import type { Env } from '../config/env.js';
import type { AuthService } from '../auth/auth.service.js';
import type { Database, ProjectRecord, WorkspaceRecord } from '../db/database.port.js';
import type { GitHubClient } from '../github/github.client.js';

const MAX_CREATE_ATTEMPTS = 5;
const TUTORIAL_DESCRIPTION =
  'Tutorial project managed by EZgit — an interactive Git learning workspace.';

export class ProjectsService {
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

  async listForUser(
    userId: string,
  ): Promise<{ projects: Project[]; activeProjectId: string | null }> {
    const workspace = await this.#workspaceForUser(userId);
    const rows = await this.#db.listProjects(workspace.id);
    const preferences = await this.#db.getPreferences(userId);
    return {
      projects: rows.map(toProject),
      activeProjectId: preferences?.activeProjectId ?? null,
    };
  }

  /**
   * Creates `tutorial-N` as a PUBLIC repository under the authenticated
   * user's GitHub account, with initial tutorial project files (README,
   * lesson skeleton) committed via `auto_init`.
   */
  async create(userId: string): Promise<ProjectCreateResult> {
    const token = await this.#auth.githubToken(userId);
    const workspace = await this.#workspaceForUser(userId);
    const login = await this.#githubLogin(userId);
    let notice: ProjectCreateNotice | null = null;

    for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt += 1) {
      const sequenceNo = await this.#db.nextSequenceNo(workspace.id);
      const name = `tutorial-${sequenceNo}`;
      const existing = await this.#db.findProjectByName(workspace.id, name);
      if (existing !== null) {
        // Should not happen (sequenceNo is max+1) — guard anyway.
        await this.#db.updateProject(existing.id, { status: 'deleted' });
        continue;
      }

      try {
        const repo = await this.#github.createRepository(token, {
          name,
          description: TUTORIAL_DESCRIPTION,
        });
        const project = await this.#db.createProject({
          workspaceId: workspace.id,
          name,
          repoFullName: repo.fullName,
          repoUrl: repo.htmlUrl,
          sequenceNo,
        });
        return { project: toProject(project), notice };
      } catch (error) {
        if (error instanceof AppError && error.code === 'PROJECT_NAME_COLLISION') {
          // Reserve the name + number as a tombstone (never reused) and retry.
          await this.#db.createProject({
            workspaceId: workspace.id,
            name,
            repoFullName: `${login}/${name}`,
            repoUrl: `${this.#env.GITHUB_WEB_URL}/${login}/${name}`,
            sequenceNo,
            status: 'deleted',
          });
          notice = 'name_skipped';
          continue;
        }
        throw error;
      }
    }
    throw new AppError('CONFLICT', {
      message: 'Could not allocate a free tutorial name on GitHub',
    });
  }

  async activate(userId: string, projectId: string): Promise<Project> {
    const project = await this.#requireProject(userId, projectId);
    await this.#db.upsertPreferences(userId, { activeProjectId: project.id });
    return toProject(project);
  }

  async getForUser(userId: string, projectId: string): Promise<Project> {
    return toProject(await this.#requireProject(userId, projectId));
  }

  async repositoryStatus(userId: string, projectId: string): Promise<ProjectRepositoryStatus> {
    const project = await this.#requireProject(userId, projectId);
    const token = await this.#auth.githubToken(userId);
    const [owner, repo] = project.repoFullName.split('/');
    const live = await this.#github.getRepository(token, owner ?? '', repo ?? project.name);
    return {
      projectId: project.id,
      repoExists: live !== null,
      repoFullName: project.repoFullName,
      canDelete: live?.permissions.admin ?? false,
      canPush: live?.permissions.push ?? false,
      githubUrl: project.repoUrl,
    };
  }

  /**
   * Deletes a repository (requirement §5): explicit confirmation is enforced
   * client-side; here we verify ownership, verify GitHub `admin` permission,
   * delete on GitHub (404 = already gone), then soft-delete the Project row
   * so the sequence history is preserved.
   */
  async delete(userId: string, projectId: string): Promise<{ projectId: string }> {
    const project = await this.#requireProject(userId, projectId);
    const token = await this.#auth.githubToken(userId);
    const [owner, repo] = project.repoFullName.split('/');
    const live = await this.#github.getRepository(token, owner ?? '', repo ?? project.name);

    if (live === null) {
      // Repository already deleted on GitHub — soft-delete locally.
      await this.#finalizeDelete(userId, project);
      return { projectId: project.id };
    }

    if (!live.permissions.admin) {
      throw new AppError('GITHUB_PERMISSION_DENIED', {
        message: 'The connected GitHub authorization cannot delete this repository',
        details: {
          reason: 'insufficient_scope',
          fallback: 'github_ui',
          githubSettingsUrl: `${this.#env.GITHUB_WEB_URL}/${project.repoFullName}/settings`,
          instructions:
            'Open the repository settings on GitHub, or reconnect with an account that has admin access.',
        },
      });
    }

    try {
      await this.#github.deleteRepository(token, owner ?? '', repo ?? project.name);
    } catch (error) {
      if (error instanceof AppError && error.code === 'NOT_FOUND') {
        await this.#finalizeDelete(userId, project);
        return { projectId: project.id };
      }
      throw error;
    }
    await this.#finalizeDelete(userId, project);
    return { projectId: project.id };
  }

  async #finalizeDelete(userId: string, project: ProjectRecord): Promise<void> {
    await this.#db.updateProject(project.id, { status: 'deleted' });
    const preferences = await this.#db.getPreferences(userId);
    if (preferences?.activeProjectId === project.id) {
      await this.#db.upsertPreferences(userId, { activeProjectId: null });
    }
  }

  async #requireProject(userId: string, projectId: string): Promise<ProjectRecord> {
    const project = await this.#db.findProjectForUser(userId, projectId);
    if (project === null) {
      throw new AppError('NOT_FOUND', { message: 'Project not found' });
    }
    return project;
  }

  async #workspaceForUser(userId: string): Promise<WorkspaceRecord> {
    const workspace = await this.#db.getWorkspaceByUserId(userId);
    if (workspace !== null) return workspace;
    return this.#db.createWorkspace(userId);
  }

  async #githubLogin(userId: string): Promise<string> {
    const connection = await this.#db.getConnectionByUserId(userId);
    return connection?.githubLogin ?? 'github';
  }
}

function toProject(row: ProjectRecord): Project {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    repoFullName: row.repoFullName,
    repoUrl: row.repoUrl,
    status: row.status,
    sequenceNo: row.sequenceNo,
    createdAt: row.createdAt.toISOString(),
    lastSyncedAt: row.lastSyncedAt?.toISOString() ?? null,
  };
}

export const PROJECTS_SERVICE = Symbol('PROJECTS_SERVICE');
