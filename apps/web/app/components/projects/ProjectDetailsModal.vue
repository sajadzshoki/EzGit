<script setup lang="ts">
/**
 * ProjectDetailsModal — mock project details with working lifecycle actions
 * (switch, reset, delete). All destructive actions go through ConfirmModal.
 */
import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseButton from '~/components/ui/BaseButton.vue';
import BaseModal from '~/components/ui/BaseModal.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectModals } from '~/composables/useProjectModals';
import { useProjectsStore } from '~/stores/projects.store';
import type { ProjectViewModel } from '~/types';

const props = defineProps<{ project: ProjectViewModel }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useAppLocale();
const projects = useProjectsStore();
const modals = useProjectModals();

const isActive = () => projects.activeProject()?.id === props.project.id;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
</script>

<template>
  <BaseModal open :title="project.name" wide @close="emit('close')">
    <div class="mb-5 flex flex-wrap items-center gap-2">
      <BaseBadge variant="accent">{{ t('projects.public') }}</BaseBadge>
      <BaseBadge v-if="isActive()" variant="success" dot>{{ t('projects.active') }}</BaseBadge>
    </div>

    <dl class="mb-5 grid grid-cols-2 gap-4">
      <div>
        <dt class="text-sm text-foreground-subtle">{{ t('projects.created') }}</dt>
        <dd class="text-base font-medium text-foreground">{{ formatDate(project.createdAt) }}</dd>
      </div>
      <div>
        <dt class="text-sm text-foreground-subtle">{{ t('projects.commits') }}</dt>
        <dd class="text-base font-medium text-foreground">{{ project.commitCount }}</dd>
      </div>
      <div class="col-span-2">
        <dt class="text-sm text-foreground-subtle">{{ t('projects.repoUrl') }}</dt>
        <dd>
          <code dir="ltr" class="font-mono text-sm text-foreground-muted">{{
            project.repoUrl
          }}</code>
        </dd>
      </div>
    </dl>

    <p class="mb-5 rounded-lg bg-surface-sunken px-4 py-3 text-sm text-foreground-muted">
      {{ t('projects.mockNotice') }}
    </p>

    <div class="flex flex-wrap justify-between gap-3">
      <div class="flex gap-3">
        <BaseButton
          variant="secondary"
          size="sm"
          @click="modals.openConfirm({ kind: 'reset', projectId: project.id })"
        >
          <IconBase name="refresh" :size="16" />
          {{ t('projects.reset') }}
        </BaseButton>
        <BaseButton
          variant="danger"
          size="sm"
          @click="modals.openConfirm({ kind: 'delete', projectId: project.id })"
        >
          <IconBase name="trash" :size="16" />
          {{ t('projects.delete') }}
        </BaseButton>
      </div>
      <BaseButton
        v-if="!isActive()"
        variant="primary"
        size="sm"
        @click="projects.setActive(project.id)"
      >
        {{ t('projects.setActive') }}
      </BaseButton>
      <BaseButton v-else variant="secondary" size="sm" @click="emit('close')">{{
        t('common.close')
      }}</BaseButton>
    </div>
  </BaseModal>
</template>
