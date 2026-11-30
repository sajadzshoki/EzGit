/**
 * Projects store — business logic for the mock project lifecycle.
 *
 * Pure Vue reactivity (no Pinia, no Nuxt): instantiable for tests, wrapped by
 * `useProjects()` for the app. Sequencing follows docs/DATABASE.md §4:
 * names are allocated from a monotonic sequence and never reused.
 */

import { reactive, readonly } from 'vue';

import type { ProjectRepository } from '~/repositories/project.repository';
import { MockProjectRepository } from '~/repositories/project.repository';
import type { ProjectViewModel } from '~/types';

export interface ProjectsState {
  projects: ProjectViewModel[];
  activeProjectId: string | null;
}

export interface ProjectsStore {
  state: ReturnType<typeof readonly<ProjectsState>>;
  activeProject: () => ProjectViewModel | null;
  /** Name the next created project will receive. */
  nextProjectName: () => string;
  setActive(id: string): ProjectViewModel | null;
  createProject(): ProjectViewModel;
  deleteProject(id: string): void;
  resetProject(id: string): void;
  projectById(id: string): ProjectViewModel | undefined;
}

export function createProjectsStore(
  repository: ProjectRepository = new MockProjectRepository(),
): ProjectsStore {
  const state = reactive<ProjectsState>({
    projects: repository.list(),
    activeProjectId: repository.list()[0]?.id ?? null,
  });

  function projectById(id: string): ProjectViewModel | undefined {
    return state.projects.find((p) => p.id === id);
  }

  function activeProject(): ProjectViewModel | null {
    return state.activeProjectId === null ? null : (projectById(state.activeProjectId) ?? null);
  }

  return {
    state: readonly(state),
    activeProject,
    projectById,
    nextProjectName: () => repository.nextName(),

    setActive(id) {
      if (projectById(id) === undefined) return null;
      state.activeProjectId = id;
      return activeProject();
    },

    createProject() {
      const { project } = repository.create();
      state.projects = repository.list();
      state.activeProjectId = project.id;
      return project;
    },

    deleteProject(id) {
      repository.remove(id);
      state.projects = repository.list();
      if (state.activeProjectId === id) {
        state.activeProjectId = state.projects[0]?.id ?? null;
      }
    },

    resetProject(id) {
      repository.reset(id);
    },
  };
}

/** App-wide singleton (one workspace, one browser session). */
let singleton: ProjectsStore | null = null;

export function useProjectsStore(): ProjectsStore {
  singleton ??= createProjectsStore();
  return singleton;
}
