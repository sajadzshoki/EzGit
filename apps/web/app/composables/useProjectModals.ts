/**
 * Project modal state — one place opens/closes project dialogs so the sidebar,
 * dashboard, and detail views share the same flows.
 */

import { reactive, readonly } from 'vue';

export type ProjectConfirmAction =
  { kind: 'delete'; projectId: string } | { kind: 'reset'; projectId: string };

const state = reactive({
  newProjectOpen: false,
  detailsProjectId: null as string | null,
  confirm: null as ProjectConfirmAction | null,
});

export function useProjectModals() {
  return {
    state: readonly(state),
    openNewProject() {
      state.newProjectOpen = true;
    },
    closeNewProject() {
      state.newProjectOpen = false;
    },
    openDetails(projectId: string) {
      state.detailsProjectId = projectId;
    },
    closeDetails() {
      state.detailsProjectId = null;
    },
    openConfirm(action: ProjectConfirmAction) {
      state.confirm = action;
    },
    closeConfirm() {
      state.confirm = null;
    },
  };
}
