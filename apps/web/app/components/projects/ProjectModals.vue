<script setup lang="ts">
/**
 * ProjectModals — single mount point for all project dialogs (new / details /
 * confirm-delete / confirm-reset). Mounted once by the default layout.
 *
 * Phase 2: deletion runs against the API. Permission failures surface a
 * GitHub fallback panel (link + instructions) — never a silent delete
 * (requirement §5).
 */
import { computed, ref } from 'vue';

import BaseButton from '~/components/ui/BaseButton.vue';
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
const deleteError = ref<Record<string, unknown> | null>(null);
const busy = ref(false);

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

const fallbackUrl = computed(() =>
  typeof deleteError.value?.['githubSettingsUrl'] === 'string'
    ? (deleteError.value['githubSettingsUrl'] as string)
    : '',
);

async function runConfirm() {
  const action = modals.state.confirm;
  if (action === null) return;
  busy.value = true;
  deleteError.value = null;
  try {
    if (action.kind === 'delete') {
      const name = projects.projectById(action.projectId)?.name ?? '';
      const ok = await projects.deleteProject(action.projectId);
      if (ok) {
        notice.value = t('projects.deleted', { name });
        modals.closeConfirm();
        modals.closeDetails();
      } else if (projects.state.error === 'GITHUB_PERMISSION_DENIED') {
        // Keep the confirm open and show the GitHub fallback instead.
        deleteError.value = projects.state.errorDetails;
      } else {
        notice.value = t(`errors.${projects.state.error ?? 'INTERNAL_ERROR'}`);
        modals.closeConfirm();
      }
    } else {
      projects.resetProject(action.projectId);
      notice.value = t('projects.resetDone');
      modals.closeConfirm();
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div>
    <NewProjectModal
      v-if="modals.state.newProjectOpen"
      @close="modals.closeNewProject()"
      @created="
        (name, nameAdjusted) =>
          (notice = nameAdjusted
            ? t('projects.createdToastSkipped', { name })
            : t('projects.createdToast', { name }))
      "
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
    >
      <!-- Permanent-deletion warning (requirement §5). -->
      <p
        v-if="modals.state.confirm.kind === 'delete'"
        class="mt-3 rounded-lg border border-state-danger-border bg-state-danger-soft px-3 py-2 text-xs font-medium text-state-danger"
      >
        {{ t('projects.deleteWarning') }}
      </p>

      <!-- Insufficient GitHub permission → manual fallback (never silent). -->
      <div
        v-if="deleteError !== null"
        class="mt-4 rounded-lg border border-border bg-surface-sunken p-3"
        role="alert"
      >
        <p class="text-sm font-semibold text-foreground">{{ t('projects.deleteDeniedTitle') }}</p>
        <p class="mt-1 text-xs leading-relaxed text-foreground-muted">
          {{ t('projects.deleteDeniedBody') }}
        </p>
        <a
          v-if="fallbackUrl !== ''"
          :href="fallbackUrl"
          target="_blank"
          rel="noreferrer"
          class="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
        >
          {{ t('projects.openGithubSettings') }}
        </a>
      </div>
    </ConfirmModal>

    <!-- Lightweight feedback for completed actions. -->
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
