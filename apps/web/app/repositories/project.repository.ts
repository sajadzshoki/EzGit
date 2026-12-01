/**
 * Project repository — data access seam for learning projects/repositories.
 *
 * `ApiProjectRepository` implements the contract against the REST API
 * (docs/ARCHITECTURE.md §4.1); `MockProjectRepository` serves seeded demo
 * data for offline tests. Stores and components depend on the interface only —
 * GitHub API calls stay backend-side (docs/GITHUB-INTEGRATION.md §1).
 */

import type { Project, ProjectCreateResult, ProjectRepositoryStatus } from '@ezgit/shared-types';

import { ApiClient, useApiClient } from '~/composables/useApi';
import type { ProjectViewModel } from '~/types';
import { MOCK_PROJECTS } from '~/data/mock-projects';

export interface CreateProjectOutcome {
  project: ProjectViewModel;
  /** True when a name collision forced the backend to skip a number. */
  nameAdjusted: boolean;
}

export interface ProjectRepository {
  list(): Promise<ProjectViewModel[]>;
  create(): Promise<CreateProjectOutcome>;
  activate(id: string): Promise<ProjectViewModel>;
  remove(id: string): Promise<void>;
  status(id: string): Promise<ProjectRepositoryStatus>;
  /** Local demo affordance (mock state reset) — a no-op against the API. */
  reset(id: string): void;
}

export function toProjectViewModel(project: Project): ProjectViewModel {
  return {
    id: project.id,
    name: project.name,
    sequenceNo: project.sequenceNo,
    repoFullName: project.repoFullName,
    repoUrl: project.repoUrl,
    visibility: 'public',
    status: project.status,
    createdAt: project.createdAt,
    commitCount: 0,
  };
}

export class ApiProjectRepository implements ProjectRepository {
  readonly #api: ApiClient;

  constructor(api: ApiClient = useApiClient()) {
    this.#api = api;
  }

  async list(): Promise<ProjectViewModel[]> {
    const { projects } = await this.#api.get<{
      projects: Project[];
      activeProjectId: string | null;
    }>('/projects');
    return projects.map(toProjectViewModel);
  }

  async create(): Promise<CreateProjectOutcome> {
    const result = await this.#api.post<ProjectCreateResult>('/projects');
    return {
      project: toProjectViewModel(result.project),
      nameAdjusted: result.notice === 'name_skipped',
    };
  }

  async activate(id: string): Promise<ProjectViewModel> {
    const project = await this.#api.post<Project>(`/projects/${encodeURIComponent(id)}/activate`);
    return toProjectViewModel(project);
  }

  async remove(id: string): Promise<void> {
    await this.#api.delete<{ projectId: string }>(`/projects/${encodeURIComponent(id)}`);
  }

  status(id: string): Promise<ProjectRepositoryStatus> {
    return this.#api.get<ProjectRepositoryStatus>(`/projects/${encodeURIComponent(id)}/status`);
  }

  reset(id: string): void {
    // Safe local recovery: workspace restore via the execution engine; the
    // remote repository is never touched (docs/GIT-ENGINE.md §8.2).
    void this.#api
      .post(`/projects/${encodeURIComponent(id)}/execution/reset`, {
        mode: 'workspace',
        confirmRemoteReset: false,
      })
      .catch(() => undefined);
  }
}

export class MockProjectRepository implements ProjectRepository {
  private projects: ProjectViewModel[];
  private counter: number;

  constructor(seed: ProjectViewModel[] = MOCK_PROJECTS) {
    this.projects = seed.map((p) => ({ ...p }));
    this.counter = seed.reduce((max, p) => Math.max(max, p.sequenceNo), 0);
  }

  list(): Promise<ProjectViewModel[]> {
    return Promise.resolve(this.projects.map((p) => ({ ...p })));
  }

  create(): Promise<CreateProjectOutcome> {
    // Sequence allocation is backend-owned semantics (docs/DATABASE.md §4):
    // monotonic per workspace, never reused after deletion.
    this.counter += 1;
    const name = `tutorial-${this.counter}`;
    const nameAdjusted = this.projects.some((p) => p.name === name);
    const project: ProjectViewModel = {
      id: `proj-${this.counter}-${Date.now()}`,
      name,
      sequenceNo: this.counter,
      repoFullName: `ezgit-mock/${name}`,
      repoUrl: `https://github.com/ezgit-mock/${name}`,
      visibility: 'public',
      status: 'active',
      createdAt: new Date().toISOString(),
      commitCount: 0,
    };
    this.projects.push(project);
    return Promise.resolve({ project: { ...project }, nameAdjusted });
  }

  activate(id: string): Promise<ProjectViewModel> {
    const project = this.projects.find((p) => p.id === id);
    return Promise.resolve({ ...(project ?? this.projects[0]!) });
  }

  remove(id: string): Promise<void> {
    this.projects = this.projects.filter((p) => p.id !== id);
    return Promise.resolve();
  }

  status(id: string): Promise<ProjectRepositoryStatus> {
    const project = this.projects.find((p) => p.id === id);
    return Promise.resolve({
      projectId: id,
      repoExists: project !== undefined,
      repoFullName: project?.repoFullName ?? '',
      canDelete: true,
      canPush: true,
      githubUrl: project?.repoUrl ?? '',
    });
  }

  reset(id: string): void {
    const project = this.projects.find((p) => p.id === id);
    if (project !== undefined) {
      project.commitCount = 0;
      project.status = 'active';
    }
  }
}
