/**
 * Project Files store — read-only sandbox file tree + content preview
 * (docs/GIT-ENGINE.md §7: minimal, NOT a code editor).
 */

import { reactive, readonly } from 'vue';

import type { FileNode, FilePreview } from '@ezgit/git-core';

import type { ExecutionRepository } from '~/repositories/execution.repository';
import { RemoteExecutionRepository } from '~/repositories/execution.repository';
import { ApiClient } from '~/composables/useApi';

export interface ProjectFilesState {
  projectId: string | null;
  nodes: FileNode[];
  selectedPath: string | null;
  preview: FilePreview | null;
  loading: boolean;
  error: string | null;
}

export interface ProjectFilesStore {
  state: ReturnType<typeof readonly<ProjectFilesState>>;
  load(projectId: string): Promise<void>;
  refresh(): Promise<void>;
  select(path: string | null): Promise<void>;
}

export function createProjectFilesStore(
  repository: ExecutionRepository = new RemoteExecutionRepository(new ApiClient()),
): ProjectFilesStore {
  const state = reactive<ProjectFilesState>({
    projectId: null,
    nodes: [],
    selectedPath: null,
    preview: null,
    loading: false,
    error: null,
  });

  async function load(projectId: string): Promise<void> {
    state.loading = true;
    state.error = null;
    try {
      state.nodes = await repository.listFiles(projectId, '');
    } catch (error) {
      state.nodes = [];
      state.error = (error as Error).message;
    } finally {
      state.loading = false;
    }
  }

  return {
    state: readonly(state),

    async load(projectId) {
      state.projectId = projectId;
      state.selectedPath = null;
      state.preview = null;
      await load(projectId);
    },

    async refresh() {
      if (state.projectId !== null) {
        await load(state.projectId);
        if (state.selectedPath !== null) {
          await this.select(state.selectedPath);
        }
      }
    },

    async select(path) {
      state.selectedPath = path;
      state.preview = null;
      if (path === null || state.projectId === null) return;
      try {
        state.preview = await repository.readFile(state.projectId, path);
      } catch (error) {
        state.error = (error as Error).message;
      }
    },
  };
}

let singleton: ProjectFilesStore | null = null;

export function useProjectFilesStore(): ProjectFilesStore {
  singleton ??= createProjectFilesStore();
  return singleton;
}
