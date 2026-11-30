<script setup lang="ts">
/** DocsCourseTab — learning paths and their lessons (mock catalog). */
import { computed } from 'vue';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import ProgressBar from '~/components/ui/ProgressBar.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';
import { MockLearningRepository } from '~/repositories/learning.repository';

const emit = defineEmits<{ openLesson: [id: string] }>();

const { t, pick } = useAppLocale();
const learning = useLearningStore();
const repository = new MockLearningRepository();

const paths = computed(() =>
  repository.paths().map((path) => ({
    ...path,
    lessons: repository.lessons(path.id),
  })),
);

const levelLabelKey: Record<string, string> = {
  beginner: 'level.beginner',
  intermediate: 'level.intermediate',
  advanced: 'level.advanced',
};
</script>

<template>
  <div class="flex flex-col gap-5">
    <section v-for="path in paths" :key="path.id">
      <div class="mb-2 flex items-center gap-2">
        <h3 class="text-base font-semibold text-foreground">{{ pick(path.title) }}</h3>
        <BaseBadge variant="accent">{{
          t(levelLabelKey[path.level] ?? 'level.beginner')
        }}</BaseBadge>
      </div>
      <p class="mb-3 text-sm text-foreground-muted prose-fa">{{ pick(path.description) }}</p>
      <div class="flex flex-col gap-1.5">
        <button
          v-for="lesson in path.lessons"
          :key="lesson.id"
          type="button"
          class="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2.5 text-start transition-colors hover:border-accent hover:bg-state-hover"
          @click="emit('openLesson', lesson.id)"
        >
          <span class="flex-1">
            <span class="block text-sm font-medium text-foreground">{{ pick(lesson.title) }}</span>
            <span class="block text-xs text-foreground-subtle">
              {{ lesson.estimatedMinutes }} min · {{ lesson.steps.length }} {{ t('docs.steps') }}
            </span>
          </span>
          <ProgressBar
            v-if="learning.lessonProgress(lesson.id).completed > 0"
            :value="learning.lessonProgress(lesson.id).completed"
            :max="learning.lessonProgress(lesson.id).total"
            class="w-20"
          />
        </button>
      </div>
    </section>
  </div>
</template>
