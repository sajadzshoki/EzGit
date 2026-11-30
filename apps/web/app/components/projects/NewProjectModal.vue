<script setup lang="ts">
/**
 * NewProjectModal — creates the next sequential mock project.
 * Name preview is backend-owned semantics (docs/DATABASE.md §4): the frontend
 * only displays the name the repository assigns.
 */
import BaseButton from '~/components/ui/BaseButton.vue';
import BaseModal from '~/components/ui/BaseModal.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectsStore } from '~/stores/projects.store';

const { t, pick } = useAppLocale();
const projects = useProjectsStore();
const emit = defineEmits<{ created: [name: string]; close: [] }>();

function create() {
  const project = projects.createProject();
  emit('created', project.name);
  emit('close');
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
        {{ projects.nextProjectName() }}
      </code>
    </div>
    <div class="flex justify-end gap-3">
      <BaseButton variant="secondary" @click="emit('close')">{{ t('common.cancel') }}</BaseButton>
      <BaseButton variant="primary" @click="create">{{ t('projects.create') }}</BaseButton>
    </div>
  </BaseModal>
</template>
