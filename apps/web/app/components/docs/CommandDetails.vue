<script setup lang="ts">
/**
 * CommandDetails — documentation entry for one Git command: syntax, what it
 * does, when to use, examples (copy + run through the terminal), expected
 * results, common errors, risk warnings, related commands and lessons
 * (task §5).
 */
import { ref } from 'vue';

import type { CommandDefinition } from '@ezgit/learning-engine';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const props = defineProps<{
  command: CommandDefinition;
  /** Present when the terminal can accept runs (learn/docs workspace). */
  runnable?: boolean;
}>();

const emit = defineEmits<{
  selectRelated: [id: string];
  selectLesson: [id: string];
  runCommand: [command: string];
}>();

const { t, pick } = useAppLocale();
const copiedIndex = ref<number | null>(null);

function relatedNames(): string[] {
  return props.command.relatedCommandIds.map((id) => id.replace(/-/g, ' '));
}

async function copyExample(command: string, index: number): Promise<void> {
  try {
    await navigator.clipboard.writeText(command);
    copiedIndex.value = index;
    setTimeout(() => {
      if (copiedIndex.value === index) copiedIndex.value = null;
    }, 1500);
  } catch {
    copiedIndex.value = null;
  }
}
</script>

<template>
  <div>
    <code
      dir="ltr"
      class="block rounded-lg bg-surface-sunken px-3 py-2 text-sm font-semibold text-accent-text"
      >{{ command.syntax }}</code
    >

    <section class="mt-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('docs.whatItDoes') }}</h4>
      <p class="text-sm text-foreground-muted prose-fa">
        {{ pick(command.explanation) }}
      </p>
    </section>

    <section class="mt-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('docs.whenToUse') }}</h4>
      <p class="text-sm text-foreground-muted prose-fa">
        {{ pick(command.whenToUse) }}
      </p>
    </section>

    <!-- Examples: copy + run (task §5) -->
    <section v-if="command.examples.length > 0" class="mt-3">
      <h4 class="mb-1.5 text-sm font-semibold text-foreground">{{ t('docs.examples') }}</h4>
      <div
        v-for="(example, index) in command.examples"
        :key="index"
        class="mb-2 rounded-lg border border-border bg-surface-sunken p-3"
      >
        <div class="flex items-start justify-between gap-2">
          <code dir="ltr" class="text-xs font-semibold text-accent-text">{{
            example.command
          }}</code>
          <div class="flex shrink-0 items-center gap-1">
            <BaseButton
              size="sm"
              variant="ghost"
              :aria-label="t('docs.copyExample')"
              @click="copyExample(example.command, index)"
            >
              <IconBase :name="copiedIndex === index ? 'check' : 'code'" class="size-3.5" />
            </BaseButton>
            <BaseButton
              v-if="runnable"
              size="sm"
              variant="secondary"
              :aria-label="t('docs.runExample')"
              @click="emit('runCommand', example.command)"
            >
              <IconBase name="terminal" class="size-3.5" />
            </BaseButton>
          </div>
        </div>
        <p class="mt-1 text-xs text-foreground-muted prose-fa">
          {{ pick(example.explanation) }}
        </p>
        <p
          dir="ltr"
          class="mt-1 rounded bg-surface px-2 py-1 font-mono text-[11px] text-success-text"
        >
          {{ pick(example.expected) }}
        </p>
      </div>
    </section>

    <section class="mt-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('docs.effect') }}</h4>
      <p class="text-sm text-foreground-muted prose-fa">
        {{ pick(command.expectedEffect) }}
      </p>
    </section>

    <!-- Common errors (task §5) -->
    <section v-if="command.commonErrors.length > 0" class="mt-3">
      <h4 class="mb-1.5 text-sm font-semibold text-foreground">{{ t('docs.commonErrors') }}</h4>
      <div
        v-for="(commonError, index) in command.commonErrors"
        :key="index"
        class="mb-2 rounded-lg border border-danger/30 bg-danger-soft p-2.5"
      >
        <p dir="ltr" class="font-mono text-[11px] text-danger-text">{{ commonError.error }}</p>
        <p class="mt-1 text-xs text-foreground-muted prose-fa">
          {{ pick(commonError.fix) }}
        </p>
      </div>
    </section>

    <section v-if="command.riskNotes && command.riskNotes.length > 0" class="mt-3">
      <h4 class="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
        <IconBase name="warning" class="size-4 text-warning" />
        {{ t('docs.risks') }}
      </h4>
      <p v-for="(note, i) in command.riskNotes" :key="i" class="text-sm text-warning-text prose-fa">
        {{ pick(note) }}
      </p>
    </section>

    <!-- Related commands (navigation) + related lessons -->
    <section class="mt-4">
      <h4 class="mb-1.5 text-sm font-semibold text-foreground">{{ t('docs.related') }}</h4>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="(name, i) in relatedNames()"
          :key="command.relatedCommandIds[i]!"
          type="button"
          class="rounded-full border border-border px-2.5 py-1 text-xs text-foreground-muted transition-colors hover:border-accent/50 hover:text-accent-text"
          @click="emit('selectRelated', command.relatedCommandIds[i]!)"
        >
          {{ name }}
        </button>
      </div>
      <div v-if="command.relatedLessonIds.length > 0" class="mt-2">
        <h4 class="mb-1.5 text-sm font-semibold text-foreground">{{ t('docs.relatedLessons') }}</h4>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="lessonId in command.relatedLessonIds"
            :key="lessonId"
            type="button"
            class="rounded-full border border-border px-2.5 py-1 text-xs text-foreground-muted transition-colors hover:border-accent/50 hover:text-accent-text"
            @click="emit('selectLesson', lessonId)"
          >
            {{ lessonId.replace(/-/g, ' ') }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
