<script setup lang="ts">
/**
 * LessonLearnTab — full lesson content: objectives, explanation, when to use,
 * syntax, examples (runnable in the bottom terminal), guided steps, exercises
 * with repository-state validation, and common mistakes (task §3, §5, §7).
 */
import { computed } from 'vue';

import type { LessonDefinition, LessonExample } from '@ezgit/learning-engine';
import type { ExerciseValidationResult } from '@ezgit/shared-types';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';

import ExerciseCard from './ExerciseCard.vue';

const learning = useLearningStore();
const { t, pick } = useAppLocale();

const props = defineProps<{
  lesson: LessonDefinition;
  projectId?: string;
  /** Latest validation outcomes by exercise id. */
  validationResults?: Record<string, ExerciseValidationResult>;
}>();

const emit = defineEmits<{
  runCommand: [command: string];
  validateExercise: [lessonId: string, exerciseId: string];
}>();

const step = computed(() => learning.currentStep.value);

function completeCurrentStep(): void {
  void learning.markCurrentStepComplete(props.projectId);
  const steps = props.lesson.steps;
  const index = steps.findIndex((s) => s.id === step.value?.id);
  const next = steps[index + 1];
  if (next !== undefined) learning.selectStep(next.id);
}

function onValidate(exerciseId: string): void {
  emit('validateExercise', props.lesson.id, exerciseId);
}
</script>

<template>
  <div>
    <!-- Lesson overview -->
    <p class="text-sm text-foreground-muted prose-fa">{{ pick(lesson.summary) }}</p>

    <section class="mt-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('learn.objectives') }}</h4>
      <ul class="space-y-1">
        <li
          v-for="(objective, index) in lesson.objectives"
          :key="index"
          class="flex items-start gap-1.5 text-sm text-foreground-muted"
        >
          <IconBase name="check" class="mt-1 size-3.5 text-success" />
          <span class="prose-fa">{{ pick(objective) }}</span>
        </li>
      </ul>
    </section>

    <section class="mt-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('learn.explanation') }}</h4>
      <p class="text-sm text-foreground-muted prose-fa">{{ pick(lesson.explanation) }}</p>
    </section>

    <section class="mt-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('learn.whenToUse') }}</h4>
      <p class="text-sm text-foreground-muted prose-fa">{{ pick(lesson.whenToUse) }}</p>
    </section>

    <!-- Command syntax + practical examples (runnable, task §5) -->
    <section class="mt-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('learn.syntax') }}</h4>
      <code
        dir="ltr"
        class="block rounded-lg bg-surface-sunken px-3 py-2 text-xs text-accent-text"
        >{{ lesson.syntax }}</code
      >

      <h4 class="mb-1 mt-3 text-sm font-semibold text-foreground">{{ t('learn.examples') }}</h4>
      <div
        v-for="(example, index) in lesson.examples"
        :key="index"
        class="mt-2 rounded-lg border border-border bg-surface-sunken p-3"
      >
        <div class="flex items-start justify-between gap-2">
          <code dir="ltr" class="text-xs font-semibold text-accent-text">{{
            (example as LessonExample).command
          }}</code>
          <BaseButton
            size="sm"
            variant="secondary"
            :aria-label="t('docs.runExample')"
            @click="emit('runCommand', (example as LessonExample).command)"
          >
            <IconBase name="terminal" class="size-3.5" />
          </BaseButton>
        </div>
        <p class="mt-1 text-xs text-foreground-muted prose-fa">
          {{ pick((example as LessonExample).explanation) }}
        </p>
        <p
          v-if="(example as LessonExample).expectedOutput"
          dir="ltr"
          class="mt-1 rounded bg-surface px-2 py-1 font-mono text-[11px] text-success-text"
        >
          {{ t('learn.expected') }}: {{ (example as LessonExample).expectedOutput }}
        </p>
      </div>
    </section>

    <!-- Active guided step -->
    <section v-if="step" class="mt-4 rounded-xl border border-accent/40 bg-accent-soft p-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('learn.currentStep') }}</h4>
      <p class="text-sm font-medium text-foreground">{{ pick(step.title) }}</p>
      <p class="mt-1 text-sm text-foreground-muted prose-fa">{{ pick(step.body) }}</p>
      <div v-if="step.commandSuggestions?.length" class="mt-2 flex flex-wrap gap-1.5">
        <button
          v-for="command in step.commandSuggestions"
          :key="command"
          dir="ltr"
          class="rounded-lg border border-border bg-surface px-2 py-1 font-mono text-xs text-accent-text hover:border-accent"
          @click="emit('runCommand', command)"
        >
          {{ command }}
        </button>
      </div>
      <div class="mt-2 flex items-center gap-2">
        <BaseButton size="sm" @click="completeCurrentStep">
          {{ t('learn.markStepDone') }}
        </BaseButton>
        <p v-if="step.expectedOutcome" class="text-xs text-foreground-subtle prose-fa">
          {{ t('learn.expected') }}: {{ pick(step.expectedOutcome) }}
        </p>
      </div>
    </section>

    <!-- Exercises (validated against real repository state, task §7) -->
    <section v-if="lesson.exercises.length > 0" class="mt-4">
      <h4 class="mb-2 text-sm font-semibold text-foreground">{{ t('learn.exercises') }}</h4>
      <div class="space-y-2.5">
        <ExerciseCard
          v-for="exercise in lesson.exercises"
          :key="exercise.id"
          :exercise="exercise"
          :complete="learning.isExerciseComplete(lesson.id, exercise.id)"
          :project-id="projectId"
          :result="validationResults?.[exercise.id] ?? null"
          @validate="onValidate"
        />
      </div>
    </section>

    <!-- Common mistakes -->
    <section v-if="lesson.commonMistakes.length > 0" class="mt-4">
      <h4 class="mb-1.5 text-sm font-semibold text-foreground">{{ t('learn.mistakes') }}</h4>
      <div
        v-for="(mistake, index) in lesson.commonMistakes"
        :key="index"
        class="mb-2 rounded-lg border border-warning/40 bg-warning-soft p-2.5"
      >
        <p class="flex items-start gap-1.5 text-xs font-medium text-warning-text">
          <IconBase name="warning" class="mt-0.5 size-3.5" />
          <span class="prose-fa">{{ pick(mistake.mistake) }}</span>
        </p>
        <p class="mt-1 text-xs text-foreground-muted prose-fa">
          {{ t('learn.correction') }}: {{ pick(mistake.correction) }}
        </p>
      </div>
    </section>
  </div>
</template>
