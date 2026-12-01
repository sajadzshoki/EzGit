<script setup lang="ts">
/**
 * LessonStepsCard — left card of the lesson workspace (Reference A):
 * level, title, progress, numbered steps, reset-project tip.
 */
import type { LessonDefinition } from '@ezgit/learning-engine';

import IconBase from '~/components/ui/IconBase.vue';
import ProgressBar from '~/components/ui/ProgressBar.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';

import LevelBadge from './LevelBadge.vue';
import LessonStepItem from './LessonStepItem.vue';

const props = defineProps<{ lesson: LessonDefinition }>();
const learning = useLearningStore();
const { t, pick } = useAppLocale();

const progress = () => learning.lessonProgress(props.lesson.id);
</script>

<template>
  <div class="rounded-xl border border-border bg-surface p-5 shadow-xs">
    <LevelBadge :level="lesson.level" />

    <h1 class="mt-3 text-3xl font-bold tracking-tight text-foreground prose-fa">
      {{ pick(lesson.title) }}
    </h1>
    <p class="mt-2 text-base text-foreground-muted prose-fa">{{ pick(lesson.summary) }}</p>

    <div class="mt-5">
      <ProgressBar :value="progress().completed" :max="progress().total" show-label />
    </div>

    <div class="mt-5 flex flex-col gap-1">
      <LessonStepItem
        v-for="(step, index) in lesson.steps"
        :key="step.id"
        :step="step"
        :index="index"
        :complete="learning.isStepComplete(lesson.id, step.id)"
        :active="learning.state.currentStepId === step.id"
        @select="learning.selectStep(step.id)"
      />
    </div>

    <div class="mt-5 flex items-start gap-3 rounded-lg bg-accent-soft px-4 py-3.5">
      <IconBase name="bulb" :size="20" class="mt-0.5 text-accent-text" />
      <p class="text-sm leading-relaxed text-accent-text prose-fa">
        <span class="font-semibold">{{ t('lesson.tip') }}</span> {{ t('lesson.tipBody') }}
      </p>
    </div>
  </div>
</template>
