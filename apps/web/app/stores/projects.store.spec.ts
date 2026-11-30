import { describe, expect, it } from 'vitest';

import { MockProjectRepository } from '~/repositories/project.repository';
import { createProjectsStore } from './projects.store';

describe('projects store', () => {
  it('lists seeded mock projects with tutorial-1 active', () => {
    const store = createProjectsStore(new MockProjectRepository());
    expect(store.state.projects.map((p) => p.name)).toEqual(['tutorial-1', 'tutorial-2']);
    expect(store.activeProject()?.name).toBe('tutorial-1');
  });

  it('allocates sequential names and never reuses numbers after deletion', () => {
    const store = createProjectsStore(new MockProjectRepository());
    expect(store.nextProjectName()).toBe('tutorial-3');
    const created = store.createProject();
    expect(created.name).toBe('tutorial-3');
    expect(store.nextProjectName()).toBe('tutorial-4');

    store.deleteProject(created.id);
    // Deletion must not renumber (docs/DATABASE.md §4):
    expect(store.nextProjectName()).toBe('tutorial-4');
    expect(store.state.projects.map((p) => p.name)).toEqual(['tutorial-1', 'tutorial-2']);
  });

  it('switches the active project', () => {
    const store = createProjectsStore(new MockProjectRepository());
    const second = store.state.projects[1]!;
    expect(store.setActive(second.id)?.name).toBe('tutorial-2');
    expect(store.activeProject()?.name).toBe('tutorial-2');
    expect(store.setActive('missing')).toBeNull();
  });

  it('falls back when the active project is deleted', () => {
    const store = createProjectsStore(new MockProjectRepository());
    const first = store.state.projects[0]!;
    store.deleteProject(first.id);
    expect(store.activeProject()?.name).toBe('tutorial-2');
    store.deleteProject(store.state.projects[0]!.id);
    expect(store.activeProject()).toBeNull();
    expect(store.state.projects).toHaveLength(0);
  });

  it('creates projects as public with repo metadata', () => {
    const store = createProjectsStore(new MockProjectRepository());
    const project = store.createProject();
    expect(project.visibility).toBe('public');
    expect(project.repoFullName).toBe('ezgit-mock/tutorial-3');
    expect(project.status).toBe('active');
  });
});
