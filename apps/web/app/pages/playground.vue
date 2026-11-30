<script setup lang="ts">
/**
 * Playground — less-guided practice area (PRD J5). Quick-run command chips
 * execute in the same mock terminal/session as lessons.
 */
import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseCard from '~/components/ui/BaseCard.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useTerminalStore } from '~/stores/terminal.store';

const { t } = useAppLocale();
const terminal = useTerminalStore();

const quickCommands = [
  'git status',
  'git add .',
  'git commit -m "practice commit"',
  'git log --oneline',
  'git branch',
  'git diff',
];

function run(command: string) {
  terminal.execute(command);
}
</script>

<template>
  <div>
    <BaseCard>
      <div class="flex items-center gap-3">
        <span
          class="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent-text"
        >
          <IconBase name="terminal" :size="22" />
        </span>
        <div>
          <h1 class="text-2xl font-bold text-foreground">{{ t('playground.title') }}</h1>
          <p class="text-base text-foreground-muted prose-fa">{{ t('playground.subtitle') }}</p>
        </div>
        <BaseBadge class="ms-auto" variant="warning" dot>{{ t('playground.mockBadge') }}</BaseBadge>
      </div>

      <div class="mt-6">
        <h2 class="mb-3 text-sm font-semibold text-foreground-muted">
          {{ t('playground.quickCommands') }}
        </h2>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="command in quickCommands"
            :key="command"
            type="button"
            dir="ltr"
            class="rounded-full border border-border bg-surface px-4 py-2 font-mono text-sm text-foreground transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-text"
            @click="run(command)"
          >
            {{ command }}
          </button>
        </div>
      </div>

      <p class="mt-6 rounded-lg bg-surface-sunken px-4 py-3 text-sm text-foreground-muted prose-fa">
        {{ t('playground.note') }}
      </p>
    </BaseCard>
  </div>
</template>
