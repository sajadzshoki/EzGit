<script setup lang="ts">
/**
 * ProjectModals — single mount point for all project dialogs (new / details /
 * confirm-delete / confirm-reset). Mounted once by the default layout.
 */
import { computed, ref } from 'vue';

import ConfirmModal from '~/components/ui/ConfirmModal.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectModals } from '~/composables/useProjectModals';
import { useProjectsStore } from '~/stores/projects.store';

import NewProjectModal from './NewProjectModal.vue';
import ProjectDetailsModal from './ProjectDetailsModal.vue';

const { t } = useAppLocale();
const modals = useProjectModals();
const projects = useProjectsStore();
const notice = ref('');

const detailsProject = computed(() =>
  modals.state.detailsProjectId === null
    ? null
    : (projects.projectById(modals.state.detailsProjectId) ?? null),
);

const confirmProject = computed(() =>
  modals.state.confirm === null
    ? null
    : (projects.projectById(modals.state.confirm.projectId) ?? null),
);

function runConfirm() {
  const action = modals.state.confirm;
  if (action === null) return;
  if (action.kind === 'delete') {
    const name = projects.projectById(action.projectId)?.name ?? '';
    projects.deleteProject(action.projectId);
    notice.value = t('projects.deleted', { name });
  } else {
    projects.resetProject(action.projectId);
    notice.value = t('projects.resetDone');
  }
  modals.closeConfirm();
  modals.closeDetails();
}
</script>

<template>
  <div>
    <NewProjectModal
      v-if="modals.state.newProjectOpen"
      @close="modals.closeNewProject()"
      @created="(name) => (notice = t('projects.createdToast', { name }))"
    />

    <ProjectDetailsModal
      v-if="detailsProject !== null"
      :project="detailsProject"
      @close="modals.closeDetails()"
    />

    <ConfirmModal
      v-if="modals.state.confirm !== null && confirmProject !== null"
      :open="true"
      :title="
        modals.state.confirm.kind === 'delete'
          ? t('projects.deleteTitle', { name: confirmProject.name })
          : t('projects.resetTitle', { name: confirmProject.name })
      "
      :body="
        modals.state.confirm.kind === 'delete' ? t('projects.deleteBody') : t('projects.resetBody')
      "
      :confirm-label="
        modals.state.confirm.kind === 'delete' ? t('projects.delete') : t('projects.reset')
      "
      :danger="modals.state.confirm.kind === 'delete'"
      @confirm="runConfirm"
      @cancel="modals.closeConfirm()"
    />

    <!-- Lightweight feedback for completed mock actions. -->
    <Teleport to="body">
      <div
        v-if="notice !== ''"
        class="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background shadow-lg"
        role="status"
      >
        {{ notice }}
        <button type="button" class="ms-2 underline" @click="notice = ''">
          {{ t('common.dismiss') }}
        </button>
      </div>
    </Teleport>
  </div>
</template>
