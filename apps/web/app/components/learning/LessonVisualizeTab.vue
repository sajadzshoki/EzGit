<script setup lang="ts">
/**
 * LessonVisualizeTab — repository-state visualization from the live mock
 * session (accurate by construction: it reads engine state, never invents).
 */
import { computed } from 'vue';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useTerminalStore } from '~/stores/terminal.store';

import CommitTimelineViz from './CommitTimelineViz.vue';

const { t } = useAppLocale();
const terminal = useTerminalStore();

const repo = computed(() => terminal.repoState());
</script>

<template>
  <div>
    <div class="mb-4 flex items-center gap-2">
      <BaseBadge variant="neutral">{{ t('visualize.mockState') }}</BaseBadge>
      <BaseBadge variant="accent">{{ repo.branch }}</BaseBadge>
      <BaseBadge variant="neutral"
        >{{ repo.commits.length }} {{ t('visualize.commits') }}</BaseBadge
      >
    </div>

    <CommitTimelineViz :commits="repo.commits" :label="t('visualize.timelineLabel')" />

    <dl class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="rounded-lg border border-border bg-surface-sunken p-3">
        <dt class="text-xs font-semibold text-foreground-subtle">{{ t('visualize.head') }}</dt>
        <dd class="mt-1 text-sm text-foreground">
          {{ t('visualize.headDesc') }}
          <code dir="ltr" class="font-mono text-xs text-accent-text">{{
            repo.commits.at(-1)?.hash ?? '—'
          }}</code>
        </dd>
      </div>
      <div class="rounded-lg border border-border bg-surface-sunken p-3">
        <dt class="text-xs font-semibold text-foreground-subtle">{{ t('visualize.branch') }}</dt>
        <dd class="mt-1 text-sm text-foreground">
          {{ t('visualize.branchDesc') }}
          <code dir="ltr" class="font-mono text-xs text-accent-text">{{ repo.branch }}</code>
        </dd>
      </div>
    </dl>

    <p class="mt-4 text-xs text-foreground-subtle prose-fa">{{ t('visualize.note') }}</p>
  </div>
</template>
