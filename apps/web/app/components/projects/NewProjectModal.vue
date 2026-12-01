<script setup lang="ts">
/**
 * NewProjectModal — creates the next sequential repository via the API.
 * The backend owns the name (docs/DATABASE.md §4): the preview is a hint and
 * the created name (plus any collision-skip notice) is what the backend
 * assigned. Loading/error states per Phase 2 requirements.
 */
import { computed, ref } from 'vue';

import BaseButton from '~/components/ui/BaseButton.vue';
import BaseModal from '~/components/ui/BaseModal.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectsStore } from '~/stores/projects.store';

const { t } = useAppLocale();
const projects = useProjectsStore();
const emit = defineEmits<{ created: [name: string, nameAdjusted: boolean]; close: [] }>();

const busy = ref(false);
const error = ref('');

const previewName = computed(() => projects.nextProjectName());

async function create() {
  busy.value = true;
  error.value = '';
  try {
    const outcome = await projects.createProject();
    if (outcome === null) {
      error.value = t(`errors.${projects.state.error ?? 'INTERNAL_ERROR'}`);
      return;
    }
    emit('created', outcome.project.name, outcome.nameAdjusted);
    emit('close');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <BaseModal :title="t('projects.newTitle')" open @close="emit('close')">
    <p class="mb-4 text-base text-foreground-muted">{{ t('projects.newBody') }}</p>
    <div
      class="mb-6 flex items-center gap-3 rounded-lg border border-border bg-surface-sunken px-4 py-3"
    >
      <span class="text-sm text-foreground-muted">{{ t('projects.name') }}</span>
      <code
        dir="ltr"
        class="rounded-md bg-surface px-2 py-1 font-mono text-sm font-semibold text-accent-text"
      >
        {{ previewName }}
      </code>
    </div>
    <p v-if="error !== ''" class="mb-4 text-sm font-medium text-state-danger" role="alert">
      {{ error }}
    </p>
    <div class="flex justify-end gap-3">
      <BaseButton variant="secondary" :disabled="busy" @click="emit('close')">
        {{ t('common.cancel') }}
      </BaseButton>
      <BaseButton variant="primary" :disabled="busy" @click="create">
        {{ busy ? t('projects.creating') : t('projects.create') }}
      </BaseButton>
    </div>
  </BaseModal>
</template>
