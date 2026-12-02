<script setup lang="ts">
/** DocsProgressTab — per-path learning progress (mock state, Phase 4 persists). */
import { computed } from 'vue';

import ProgressBar from '~/components/ui/ProgressBar.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';
import { CatalogLearningRepository } from '~/repositories/learning.repository';

const { t, pick } = useAppLocale();
const learning = useLearningStore();
const repository = new CatalogLearningRepository();

const rows = computed(() =>
  repository.paths().map((path) => {
    const lessons = repository.lessons(path.id);
    const completed = lessons.reduce(
      (sum, lesson) => sum + learning.lessonProgress(lesson.id).completed,
      0,
    );
    const total = lessons.reduce((sum, lesson) => sum + lesson.steps.length, 0);
    return { path, completed, total, lessonCount: lessons.length };
  }),
);
</script>

<template>
  <div class="flex flex-col gap-4">
    <div
      v-for="row in rows"
      :key="row.path.id"
      class="rounded-lg border border-border bg-surface p-4"
    >
      <div class="mb-1 flex items-center justify-between">
        <h3 class="text-sm font-semibold text-foreground">{{ pick(row.path.title) }}</h3>
        <span class="text-xs text-foreground-subtle">
          {{ row.lessonCount }} {{ t('docs.lessons') }}
        </span>
      </div>
      <ProgressBar :value="row.completed" :max="row.total" show-label />
    </div>
    <p class="text-xs text-foreground-subtle">{{ t('docs.progressNote') }}</p>
  </div>
</template>
