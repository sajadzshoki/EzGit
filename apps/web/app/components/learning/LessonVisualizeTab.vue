<script setup lang="ts">
/**
 * LessonVisualizeTab — repository state visualizations from REAL engine state
 * (task §8): commit timeline + branches + HEAD, working directory / staging
 * area, and file tree. Rendering is separate from state parsing
 * (`@ezgit/learning-engine` snapshots); this component only draws them, and
 * shows "unknown" when a snapshot is missing — it never invents state.
 */
import { computed, onMounted, ref, watch } from 'vue';

import type { RepoStateSnapshot } from '@ezgit/learning-engine';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProgressRepo } from '~/composables/useProgressRepo';

import CommitTimelineViz from './CommitTimelineViz.vue';

const props = defineProps<{ projectId?: string }>();

const { t } = useAppLocale();
const progressRepo = useProgressRepo();

const snapshot = ref<RepoStateSnapshot | null>(null);
const loading = ref(false);

/** Rendering-only derivations from the parsed snapshot (never invented). */
const detached = computed(() => snapshot.value?.headBranch === null);
const timelineCommits = computed(() =>
  (snapshot.value?.commits ?? []).map((c) => ({ hash: c.hash, message: c.subject })),
);
const stagedFiles = computed(() =>
  (snapshot.value?.status ?? []).filter((entry) => entry.staged).map((entry) => entry.path),
);
const unstagedFiles = computed(() =>
  (snapshot.value?.status ?? []).filter((entry) => entry.unstaged).map((entry) => entry.path),
);

async function refresh(): Promise<void> {
  if (props.projectId === undefined) return;
  loading.value = true;
  try {
    snapshot.value = await progressRepo.repoState(props.projectId);
  } finally {
    loading.value = false;
  }
}

onMounted(refresh);
watch(() => props.projectId, refresh);
</script>

<template>
  <div>
    <div class="mb-3 flex items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <BaseBadge variant="accent">{{ snapshot?.headBranch ?? '—' }}</BaseBadge>
        <BaseBadge v-if="detached" variant="warning">{{ t('visualize.detached') }}</BaseBadge>
        <BaseBadge variant="neutral"
          >{{ snapshot?.commits.length ?? 0 }} {{ t('visualize.commits') }}</BaseBadge
        >
      </div>
      <BaseButton size="sm" variant="secondary" :disabled="loading" @click="refresh">
        <IconBase name="refresh" class="size-3.5" />
        {{ t('common.refresh') }}
      </BaseButton>
    </div>

    <p v-if="projectId === undefined" class="text-sm text-foreground-subtle prose-fa">
      {{ t('visualize.noProject') }}
    </p>

    <template v-else-if="snapshot">
      <!-- Commit timeline + branches -->
      <CommitTimelineViz :commits="timelineCommits" :label="t('visualize.timelineLabel')" />

      <div class="mt-3 rounded-lg border border-border bg-surface-sunken p-3">
        <h4 class="text-xs font-semibold text-foreground-subtle">{{ t('visualize.branches') }}</h4>
        <div class="mt-1.5 flex flex-wrap gap-1.5">
          <BaseBadge
            v-for="branch in snapshot.branches"
            :key="branch"
            :variant="branch === snapshot.headBranch ? 'accent' : 'neutral'"
          >
            {{ branch }}
          </BaseBadge>
          <p v-if="snapshot.branches.length === 0" class="text-xs text-foreground-subtle">—</p>
        </div>
      </div>

      <!-- Working directory + staging area -->
      <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div class="rounded-lg border border-border bg-surface-sunken p-3">
          <h4 class="flex items-center gap-1 text-xs font-semibold text-foreground-subtle">
            <IconBase name="check" class="size-3.5 text-success" />{{ t('visualize.staged') }}
          </h4>
          <ul class="mt-1.5 space-y-1">
            <li
              v-for="file in stagedFiles"
              :key="file"
              dir="ltr"
              class="truncate font-mono text-[11px] text-foreground"
            >
              {{ file }}
            </li>
            <li v-if="stagedFiles.length === 0" class="text-[11px] text-foreground-subtle">
              {{ t('visualize.empty') }}
            </li>
          </ul>
        </div>
        <div class="rounded-lg border border-border bg-surface-sunken p-3">
          <h4 class="flex items-center gap-1 text-xs font-semibold text-foreground-subtle">
            <IconBase name="code" class="size-3.5 text-warning" />{{ t('visualize.unstaged') }}
          </h4>
          <ul class="mt-1.5 space-y-1">
            <li
              v-for="file in unstagedFiles"
              :key="file"
              dir="ltr"
              class="truncate font-mono text-[11px] text-foreground"
            >
              {{ file }}
            </li>
            <li v-if="unstagedFiles.length === 0" class="text-[11px] text-foreground-subtle">
              {{ t('visualize.empty') }}
            </li>
          </ul>
        </div>
        <div class="rounded-lg border border-border bg-surface-sunken p-3">
          <h4 class="flex items-center gap-1 text-xs font-semibold text-foreground-subtle">
            <IconBase name="file" class="size-3.5 text-accent-text" />{{ t('visualize.untracked') }}
          </h4>
          <ul class="mt-1.5 space-y-1">
            <li
              v-for="file in snapshot.untrackedFiles"
              :key="file"
              dir="ltr"
              class="truncate font-mono text-[11px] text-foreground"
            >
              {{ file }}
            </li>
            <li
              v-if="snapshot.untrackedFiles.length === 0"
              class="text-[11px] text-foreground-subtle"
            >
              {{ t('visualize.empty') }}
            </li>
          </ul>
        </div>
      </div>

      <!-- Repository structure + remote + stash + tags -->
      <dl class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="rounded-lg border border-border bg-surface-sunken p-3">
          <dt class="text-xs font-semibold text-foreground-subtle">
            {{ t('visualize.fileTree') }}
          </dt>
          <dd class="mt-1 max-h-32 overflow-y-auto">
            <p
              v-for="file in snapshot.files"
              :key="file"
              dir="ltr"
              class="truncate font-mono text-[11px] text-foreground"
            >
              {{ file }}
            </p>
            <p v-if="snapshot.files.length === 0" class="text-xs text-foreground-subtle">—</p>
          </dd>
        </div>
        <div class="rounded-lg border border-border bg-surface-sunken p-3">
          <dt class="text-xs font-semibold text-foreground-subtle">{{ t('visualize.sync') }}</dt>
          <dd class="mt-1 space-y-1 text-sm text-foreground">
            <p>
              {{ t('visualize.remotes') }}:
              <span v-if="snapshot.remotes.length > 0" dir="ltr" class="font-mono text-xs">{{
                snapshot.remotes.join(', ')
              }}</span>
              <span v-else class="text-foreground-subtle">—</span>
            </p>
            <p>
              {{ t('visualize.stash') }}:
              <span class="font-mono text-xs">{{ snapshot.stashCount }}</span>
            </p>
            <p>
              {{ t('visualize.tags') }}:
              <span v-if="snapshot.tags.length > 0" dir="ltr" class="font-mono text-xs">{{
                snapshot.tags.join(', ')
              }}</span>
              <span v-else class="text-foreground-subtle">—</span>
            </p>
            <p dir="ltr" class="font-mono text-[11px] text-foreground-subtle">
              HEAD: {{ snapshot.headCommit ?? '—' }}
            </p>
          </dd>
        </div>
      </dl>
    </template>
  </div>
</template>
