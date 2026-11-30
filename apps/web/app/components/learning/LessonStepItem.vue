<script setup lang="ts">
/**
 * LessonStepItem — numbered step row with command chip (Reference A).
 * Click selects the step; completed/active/todo states are token-driven.
 */
import type { LessonStep } from '@ezgit/learning-engine';

import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const props = defineProps<{
  step: LessonStep;
  index: number;
  complete: boolean;
  active: boolean;
}>();
const emit = defineEmits<{ select: [] }>();

const { t, pick } = useAppLocale();
</script>

<template>
  <button
    type="button"
    class="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-start transition-colors"
    :class="active ? 'bg-state-selected' : 'hover:bg-state-hover'"
    @click="emit('select')"
  >
    <span
      class="flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold"
      :class="
        complete
          ? 'bg-accent text-on-accent'
          : active
            ? 'border-2 border-accent bg-accent-soft text-accent-text'
            : 'bg-surface-sunken text-foreground-subtle'
      "
    >
      <IconBase v-if="complete" name="check" :size="15" />
      <template v-else>{{ index + 1 }}</template>
    </span>
    <span class="flex-1">
      <span class="block text-base font-medium text-foreground">{{ pick(step.title) }}</span>
      <span v-if="active" class="mt-0.5 block text-sm text-foreground-muted prose-fa">
        {{ pick(step.body) }}
      </span>
    </span>
    <code
      v-if="step.commandSuggestions && step.commandSuggestions.length > 0"
      dir="ltr"
      class="rounded-md bg-surface-sunken px-2.5 py-1 font-mono text-xs text-foreground-muted"
    >
      {{ step.commandSuggestions[0] }}
    </code>
  </button>
</template>
