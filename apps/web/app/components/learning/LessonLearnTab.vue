<script setup lang="ts">
/**
 * LessonLearnTab — concept content + embedded visualization + active step
 * guidance (Reference A: "What is a Commit?" … "When to use it?").
 */
import { computed } from 'vue';

import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';
import { useTerminalStore } from '~/stores/terminal.store';

import CommitTimelineViz from './CommitTimelineViz.vue';

const emit = defineEmits<{ runCommand: [command: string] }>();

const { t, pick } = useAppLocale();
const learning = useLearningStore();
const terminal = useTerminalStore();

const lesson = computed(() => learning.currentLesson());
const activeStep = computed(
  () =>
    lesson.value.steps.find((s) => s.id === learning.state.currentStepId) ?? lesson.value.steps[0],
);

function completeAndNext() {
  learning.markCurrentStepComplete();
  const steps = lesson.value.steps;
  const index = steps.findIndex((s) => s.id === learning.state.currentStepId);
  const next = steps[index + 1];
  if (next !== undefined) learning.selectStep(next.id);
}
</script>

<template>
  <div>
    <template v-if="lesson.concept">
      <h2 class="text-xl font-semibold text-foreground prose-fa">
        {{ pick(lesson.concept.question) }}
      </h2>
      <p class="mt-2 text-base leading-relaxed text-foreground-muted prose-fa">
        {{ pick(lesson.concept.answer) }}
      </p>

      <CommitTimelineViz
        class="mt-4"
        :commits="terminal.repoState().commits"
        :label="t('lesson.vizLabel')"
      />

      <h2
        v-if="lesson.concept.whenToUse"
        class="mt-5 text-xl font-semibold text-foreground prose-fa"
      >
        {{ t('lesson.whenToUse') }}
      </h2>
      <p
        v-if="lesson.concept.whenToUse"
        class="mt-2 text-base leading-relaxed text-foreground-muted prose-fa"
      >
        {{ pick(lesson.concept.whenToUse) }}
      </p>
    </template>

    <!-- Active step guidance -->
    <div v-if="activeStep" class="mt-5 rounded-md border border-border bg-surface-sunken p-4">
      <h3 class="text-sm font-semibold text-foreground prose-fa">
        {{ t('lesson.nowTry') }} — {{ pick(activeStep.title) }}
      </h3>
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <code
          v-for="command in activeStep.commandSuggestions ?? []"
          :key="command"
          dir="ltr"
          class="rounded-md bg-surface px-2.5 py-1.5 font-mono text-sm text-accent-text"
        >
          {{ command }}
        </code>
        <BaseButton
          v-for="command in activeStep.commandSuggestions ?? []"
          :key="`run-${command}`"
          variant="primary"
          size="sm"
          @click="emit('runCommand', command)"
        >
          <IconBase name="play" :size="14" />
          {{ t('lesson.run') }}
        </BaseButton>
      </div>
      <p v-if="activeStep.expectedOutcome" class="mt-2 text-sm text-foreground-muted prose-fa">
        {{ pick(activeStep.expectedOutcome) }}
      </p>
      <BaseButton class="mt-3" variant="secondary" size="sm" @click="completeAndNext">
        <IconBase name="check" :size="15" />
        {{ t('lesson.markComplete') }}
      </BaseButton>
    </div>
  </div>
</template>
