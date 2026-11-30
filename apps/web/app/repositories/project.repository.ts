/**
 * Project repository — data access seam for projects.
 *
 * Phase 1: `MockProjectRepository` serves seeded mock data.
 * Phase 2: a `ApiProjectRepository` implements the same interface against the
 * REST API (docs/ARCHITECTURE.md §4.1); stores and components do not change.
 */

import type { ProjectViewModel } from '~/types';
import { MOCK_PROJECTS } from '~/data/mock-projects';

export interface CreateProjectResult {
  project: ProjectViewModel;
  /** True when the requested name was taken and the next sequence was used. */
  nameAdjusted: boolean;
}

export interface ProjectRepository {
  list(): ProjectViewModel[];
  /** Next project name without creating anything (`tutorial-N`). */
  nextName(): string;
  create(): CreateProjectResult;
  remove(id: string): ProjectViewModel[];
  reset(id: string): void;
}

export class MockProjectRepository implements ProjectRepository {
  private projects: ProjectViewModel[];
  private counter: number;

  constructor(seed: ProjectViewModel[] = MOCK_PROJECTS) {
    this.projects = seed.map((p) => ({ ...p }));
    this.counter = seed.reduce((max, p) => Math.max(max, p.sequenceNo), 0);
  }

  list(): ProjectViewModel[] {
    return this.projects.map((p) => ({ ...p }));
  }

  nextName(): string {
    return `tutorial-${this.counter + 1}`;
  }

  create(): CreateProjectResult {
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
    return { project, nameAdjusted };
  }

  remove(id: string): ProjectViewModel[] {
    // Mock performs a hard remove; the API soft-deletes (docs/DATABASE.md §3).
    this.projects = this.projects.filter((p) => p.id !== id);
    return this.list();
  }

  reset(_id: string): void {
    // Mock reset only signals success; state restoration is Phase 3 scope.
  }
}
