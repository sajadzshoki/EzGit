import { describe, expect, it } from 'vitest';

import { AppError } from '@ezgit/shared-types';

import { MockProjectRepository } from '~/repositories/project.repository';
import type { ProjectRepository } from '~/repositories/project.repository';
import { createProjectsStore } from './projects.store';

async function seeded() {
  const store = createProjectsStore(new MockProjectRepository());
  await store.load();
  return store;
}

describe('projects store', () => {
  it('loads seeded mock projects with tutorial-1 active', async () => {
    const store = await seeded();
    expect(store.state.projects.map((p) => p.name)).toEqual(['tutorial-1', 'tutorial-2']);
    expect(store.activeProject()?.name).toBe('tutorial-1');
  });

  it('allocates sequential names and never reuses numbers after deletion', async () => {
    const store = await seeded();
    expect(store.nextProjectName()).toBe('tutorial-3');
    const outcome = await store.createProject();
    expect(outcome?.project.name).toBe('tutorial-3');
    expect(store.nextProjectName()).toBe('tutorial-4');

    await store.deleteProject(outcome!.project.id);
    // Deletion must not renumber (docs/DATABASE.md §4):
    expect(store.nextProjectName()).toBe('tutorial-4');
    expect(store.state.projects.map((p) => p.name)).toEqual(['tutorial-1', 'tutorial-2']);
  });

  it('switches the active project', async () => {
    const store = await seeded();
    const second = store.state.projects[1]!;
    expect((await store.setActive(second.id))?.name).toBe('tutorial-2');
    expect(store.activeProject()?.name).toBe('tutorial-2');
    expect(await store.setActive('missing')).toBeNull();
  });

  it('falls back when the active project is deleted', async () => {
    const store = await seeded();
    const first = store.state.projects[0]!;
    await store.deleteProject(first.id);
    expect(store.activeProject()?.name).toBe('tutorial-2');
    await store.deleteProject(store.state.projects[0]!.id);
    expect(store.activeProject()).toBeNull();
    expect(store.state.projects).toHaveLength(0);
  });

  it('creates projects as public with repo metadata', async () => {
    const store = await seeded();
    const outcome = await store.createProject();
    const project = outcome!.project;
    expect(project.visibility).toBe('public');
    expect(project.repoFullName).toBe('ezgit-mock/tutorial-3');
    expect(project.status).toBe('active');
  });

  it('surfaces name-skip notices from the backend', async () => {
    const repository = new MockProjectRepository();
    const original = repository.create.bind(repository);
    repository.create = () => original().then((outcome) => ({ ...outcome, nameAdjusted: true }));
    const store = createProjectsStore(repository);
    await store.load();

    const outcome = await store.createProject();
    expect(outcome?.nameAdjusted).toBe(true);
  });

  it('keeps GitHub fallback details on permission failures (never a silent delete)', async () => {
    const failing: ProjectRepository = {
      list: () => Promise.resolve([]),
      create: () => Promise.reject(new AppError('GITHUB_NOT_CONNECTED')),
      activate: () => Promise.reject(new AppError('NOT_FOUND')),
      remove: () =>
        Promise.reject(
          new AppError('GITHUB_PERMISSION_DENIED', {
            details: {
              fallback: 'github_ui',
              githubSettingsUrl: 'https://github.com/settings',
            },
          }),
        ),
      status: () => Promise.reject(new AppError('NOT_FOUND')),
      reset: () => undefined,
    };
    const store = createProjectsStore(failing);
    await store.load();

    const ok = await store.deleteProject('proj-x');
    expect(ok).toBe(false);
    expect(store.state.error).toBe('GITHUB_PERMISSION_DENIED');
    expect(store.state.errorDetails?.['githubSettingsUrl']).toBe('https://github.com/settings');
  });

  it('reports creation errors without touching state', async () => {
    const failing: ProjectRepository = {
      list: () => Promise.resolve([]),
      create: () => Promise.reject(new AppError('GITHUB_RATE_LIMITED')),
      activate: () => Promise.reject(new AppError('NOT_FOUND')),
      remove: () => Promise.reject(new AppError('NOT_FOUND')),
      status: () => Promise.reject(new AppError('NOT_FOUND')),
      reset: () => undefined,
    };
    const store = createProjectsStore(failing);
    await store.load();

    expect(await store.createProject()).toBeNull();
    expect(store.state.error).toBe('GITHUB_RATE_LIMITED');
    expect(store.state.creating).toBe(false);
  });
});
