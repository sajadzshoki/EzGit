<script setup lang="ts">
/**
 * RepositorySummary — "Your Repository" section (dashboard reference):
 * active repo card, visibility badge, activity info, New Project + delete.
 */
import { computed } from 'vue';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectModals } from '~/composables/useProjectModals';
import { useProjectsStore } from '~/stores/projects.store';
import { formatRelativeTime } from '~/utils/localized';

const { t } = useAppLocale();
const projects = useProjectsStore();
const modals = useProjectModals();

const active = computed(() => projects.activeProject());

function confirmDeleteActive() {
  const project = active.value;
  if (project !== null) modals.openConfirm({ kind: 'delete', projectId: project.id });
}
</script>

<template>
  <section class="mt-5">
    <div class="mb-2.5 flex items-center justify-between">
      <h2 class="flex items-center gap-2 text-xl font-semibold text-foreground">
        <IconBase name="branch" :size="19" class="text-accent-text" />
        {{ t('projects.yourRepository') }}
      </h2>
      <div class="flex items-center gap-2">
        <BaseButton variant="secondary" size="sm" @click="modals.openNewProject()">
          <IconBase name="plus" :size="15" />
          {{ t('projects.new') }}
        </BaseButton>
        <button
          type="button"
          class="rounded-md border border-border bg-surface p-1.5 text-foreground-muted transition-colors hover:border-danger hover:text-danger-text"
          :aria-label="t('projects.delete')"
          :title="t('projects.delete')"
          @click="confirmDeleteActive"
        >
          <IconBase name="trash" :size="16" />
        </button>
      </div>
    </div>

    <button
      v-if="active !== null"
      type="button"
      class="flex w-full items-center gap-3.5 rounded-xl border border-border bg-surface p-4 text-start shadow-xs transition-colors hover:bg-state-hover"
      @click="modals.openDetails(active.id)"
    >
      <span
        class="flex size-10 items-center justify-center rounded-full bg-surface-sunken text-foreground"
      >
        <IconBase name="github" :size="20" />
      </span>
      <span class="flex-1">
        <span class="flex items-center gap-2">
          <span class="text-base font-semibold text-foreground">{{ active.name }}</span>
          <BaseBadge variant="accent">{{ t('projects.public') }}</BaseBadge>
        </span>
        <span class="mt-0.5 block text-xs text-foreground-muted">
          {{ t('projects.createdAgo', { when: formatRelativeTime(active.createdAt) }) }}
          • {{ t('projects.commitCount', active.commitCount) }}
        </span>
      </span>
      <BaseBadge variant="success" dot>{{ t('projects.active') }}</BaseBadge>
      <IconBase name="chevron-right" :size="16" class="text-foreground-subtle rtl:rotate-180" />
    </button>
  </section>
</template>
