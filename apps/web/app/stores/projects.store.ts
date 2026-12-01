/**
 * Projects store — business logic for the project lifecycle against the
 * repository seam (API-backed in the app, mock in tests).
 *
 * Pure Vue reactivity (no Pinia, no Nuxt): instantiable for tests, wrapped by
 * `useProjectsStore()` for the app. Sequencing follows docs/DATABASE.md §4:
 * names are allocated by the backend from a monotonic sequence and never
 * reused; the UI surfaces `name_skipped` notices and permission failures
 * (requirement §5 — never a silent delete).
 */

import { reactive, readonly } from 'vue';

import { AppError } from '@ezgit/shared-types';

import type { ProjectRepository } from '~/repositories/project.repository';
import { ApiProjectRepository } from '~/repositories/project.repository';
import type { ProjectViewModel } from '~/types';

export interface ProjectsState {
  projects: ProjectViewModel[];
  activeProjectId: string | null;
  loading: boolean;
  creating: boolean;
  deleting: boolean;
  /** Stable ErrorCode of the last failure (localized by the UI), or null. */
  error: string | null;
  /** Extra failure context (e.g. GitHub fallback link for permission errors). */
  errorDetails: Record<string, unknown> | null;
}

export interface CreateOutcome {
  project: ProjectViewModel;
  nameAdjusted: boolean;
}

export interface ProjectsStore {
  state: ReturnType<typeof readonly<ProjectsState>>;
  activeProject: () => ProjectViewModel | null;
  /** Display hint for the next created project's name (`tutorial-N`). */
  nextProjectName: () => string;
  projectById: (id: string) => ProjectViewModel | undefined;
  load(): Promise<void>;
  setActive(id: string): Promise<ProjectViewModel | null>;
  createProject(): Promise<CreateOutcome | null>;
  deleteProject(id: string): Promise<boolean>;
  resetProject(id: string): void;
  clearError(): void;
}

export function createProjectsStore(
  repository: ProjectRepository = new ApiProjectRepository(),
): ProjectsStore {
  const state = reactive<ProjectsState>({
    projects: [],
    activeProjectId: null,
    loading: false,
    creating: false,
    deleting: false,
    error: null,
    errorDetails: null,
  });

  // Highest sequence number ever observed (incl. deleted projects) so the
  // next-name hint never suggests a reused number (DATABASE.md §4).
  let highestSequence = 0;

  function projectById(id: string): ProjectViewModel | undefined {
    return state.projects.find((p) => p.id === id);
  }

  function activeProject(): ProjectViewModel | null {
    return state.activeProjectId === null ? null : (projectById(state.activeProjectId) ?? null);
  }

  function toErrorState(error: unknown): void {
    if (error instanceof AppError) {
      state.error = error.code;
      state.errorDetails = error.details ?? null;
    } else {
      state.error = 'INTERNAL_ERROR';
      state.errorDetails = null;
    }
  }

  async function refreshList(): Promise<void> {
    state.projects = await repository.list();
    for (const project of state.projects) {
      highestSequence = Math.max(highestSequence, project.sequenceNo);
    }
    if (state.activeProjectId !== null && projectById(state.activeProjectId) === undefined) {
      state.activeProjectId = state.projects[0]?.id ?? null;
    }
    if (state.activeProjectId === null) {
      state.activeProjectId = state.projects[0]?.id ?? null;
    }
  }

  return {
    state: readonly(state),
    activeProject,
    projectById,
    clearError() {
      state.error = null;
      state.errorDetails = null;
    },

    nextProjectName: () => `tutorial-${highestSequence + 1}`,

    async load() {
      state.loading = true;
      state.error = null;
      try {
        await refreshList();
      } catch (error) {
        toErrorState(error);
      } finally {
        state.loading = false;
      }
    },

    async setActive(id) {
      if (projectById(id) === undefined) return null;
      try {
        await repository.activate(id);
        state.activeProjectId = id;
        return activeProject();
      } catch (error) {
        toErrorState(error);
        return null;
      }
    },

    async createProject() {
      state.creating = true;
      state.error = null;
      state.errorDetails = null;
      try {
        const outcome = await repository.create();
        highestSequence = Math.max(highestSequence, outcome.project.sequenceNo);
        await refreshList();
        state.activeProjectId = outcome.project.id;
        return outcome;
      } catch (error) {
        toErrorState(error);
        return null;
      } finally {
        state.creating = false;
      }
    },

    async deleteProject(id) {
      state.deleting = true;
      state.error = null;
      state.errorDetails = null;
      try {
        await repository.remove(id);
        await refreshList();
        if (state.activeProjectId === id || projectById(id) === undefined) {
          state.activeProjectId = state.projects[0]?.id ?? null;
        }
        return true;
      } catch (error) {
        // Permission failures keep their GitHub fallback details for the UI.
        toErrorState(error);
        return false;
      } finally {
        state.deleting = false;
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

/** Test hook: drops the singleton so the next use creates a fresh store. */
export function resetProjectsStore(): void {
  singleton = null;
}

/** Test hook: installs a store instance (mock repositories) for component tests. */
export function setProjectsStoreForTests(store: ProjectsStore | null): void {
  singleton = store;
}
