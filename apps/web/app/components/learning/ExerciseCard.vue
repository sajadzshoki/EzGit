<script setup lang="ts">
/**
 * ExerciseCard — guided exercise with validation criteria and server-side,
 * repository-state validation results (task §7). The check runs against the
 * ACTUAL repository — the user sees every check's outcome, including failures.
 */
import { ref } from 'vue';

import type { LessonExercise } from '@ezgit/learning-engine';
import type { ExerciseValidationResult } from '@ezgit/shared-types';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const props = defineProps<{
  exercise: LessonExercise;
  complete: boolean;
  projectId?: string;
  /** Latest validation outcome for this exercise (from the parent). */
  result?: ExerciseValidationResult | null;
}>();

const emit = defineEmits<{ validate: [exerciseId: string] }>();

const { t, pick } = useAppLocale();

const hintsOpen = ref(false);

function check(): void {
  if (props.projectId === undefined) return;
  emit('validate', props.exercise.id);
}
</script>

<template>
  <div
    class="rounded-xl border bg-surface p-3.5"
    :class="complete ? 'border-success/50' : 'border-border'"
  >
    <div class="flex items-start gap-2">
      <Icon
        :name="complete ? 'check' : 'target'"
        class="mt-0.5"
        :class="complete ? 'text-success' : 'text-accent-text'"
      />
      <div class="flex-1">
        <div class="flex items-center gap-2">
          <p class="text-sm font-semibold text-foreground">{{ pick(exercise.task) }}</p>
          <BaseBadge v-if="complete" variant="success">{{ t('exercises.done') }}</BaseBadge>
        </div>

        <p class="mt-1.5 text-xs text-foreground-subtle">
          <span class="font-semibold">{{ t('exercises.criteria') }}:</span>
          <span class="prose-fa"> {{ pick(exercise.criteria) }}</span>
        </p>

        <button
          v-if="exercise.hints.length > 0"
          type="button"
          class="mt-2 flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
          :aria-expanded="hintsOpen"
          @click="hintsOpen = !hintsOpen"
        >
          <IconBase :name="hintsOpen ? 'chevron-down' : 'chevron-right'" class="size-3.5" />
          {{ t('exercises.hints') }}
        </button>
        <ul v-if="hintsOpen" class="mt-1 space-y-1">
          <li
            v-for="(hint, index) in exercise.hints"
            :key="index"
            class="rounded-lg bg-surface-sunken px-2.5 py-1.5 text-xs text-foreground-muted prose-fa"
          >
            {{ pick(hint) }}
          </li>
        </ul>

        <div class="mt-2.5 flex items-center gap-2">
          <BaseButton v-if="!complete" size="sm" :disabled="projectId === undefined" @click="check">
            {{ t('exercises.check') }}
          </BaseButton>
          <span v-if="projectId === undefined" class="text-xs text-foreground-subtle prose-fa">{{
            t('exercises.noProject')
          }}</span>
        </div>

        <!-- Validation results: every check, pass or fail (task §7). -->
        <div v-if="result" class="mt-2.5 space-y-1">
          <div
            v-for="(checkItem, index) in result.checks"
            :key="index"
            class="flex items-start gap-1.5 rounded-lg px-2 py-1.5 text-xs"
            :class="
              checkItem.passed
                ? 'bg-success-soft text-success-text'
                : 'bg-danger-soft text-danger-text'
            "
          >
            <IconBase :name="checkItem.passed ? 'check' : 'warning'" class="mt-0.5 size-3.5" />
            <span dir="ltr" class="font-mono">{{ checkItem.type }}</span>
            <span class="prose-fa">{{ checkItem.detail }}</span>
          </div>
          <p
            class="text-xs font-semibold"
            :class="result.passed ? 'text-success-text' : 'text-danger-text'"
          >
            {{ result.passed ? t('exercises.passed') : t('exercises.failed') }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
