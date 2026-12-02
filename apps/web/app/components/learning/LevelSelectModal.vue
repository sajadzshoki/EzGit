<script setup lang="ts">
/**
 * LevelSelectModal — onboarding level selection (task §2, PRD journey J1).
 * Shown on first entry (no learning profile) and when the user asks to change
 * level. Choosing a level recommends a path — it NEVER restricts access to
 * other lessons or docs.
 */
import { ref } from 'vue';

import type { UserLevel } from '@ezgit/shared-types';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const emit = defineEmits<{ close: []; select: [level: UserLevel] }>();

const { t } = useAppLocale();
const selected = ref<UserLevel>('beginner');

const levels: Array<{
  id: UserLevel;
  titleKey: string;
  descKey: string;
  badge: 'success' | 'accent' | 'warning';
}> = [
  { id: 'beginner', titleKey: 'level.beginner', descKey: 'level.beginnerDesc', badge: 'success' },
  {
    id: 'intermediate',
    titleKey: 'level.intermediate',
    descKey: 'level.intermediateDesc',
    badge: 'accent',
  },
  { id: 'advanced', titleKey: 'level.advanced', descKey: 'level.advancedDesc', badge: 'warning' },
];
</script>

<template>
  <div
    class="fixed inset-0 z-40 flex items-center justify-center bg-overlay p-4"
    role="dialog"
    aria-modal="true"
  >
    <div class="w-full max-w-lg rounded-2xl border border-border bg-surface p-5 shadow-xl">
      <div class="mb-4">
        <h2 class="text-lg font-bold text-foreground">{{ t('level.title') }}</h2>
        <p class="mt-1 text-sm text-foreground-muted prose-fa">{{ t('level.subtitle') }}</p>
      </div>

      <div class="space-y-2.5">
        <button
          v-for="level in levels"
          :key="level.id"
          type="button"
          class="flex w-full items-start gap-3 rounded-xl border p-3 text-start transition-colors"
          :class="
            selected === level.id
              ? 'border-accent bg-accent-soft'
              : 'border-border hover:border-accent/40'
          "
          :aria-pressed="selected === level.id"
          @click="selected = level.id"
        >
          <BaseBadge :variant="level.badge">{{ t(level.titleKey) }}</BaseBadge>
          <span class="flex-1 text-sm text-foreground-muted prose-fa">{{ t(level.descKey) }}</span>
          <IconBase v-if="selected === level.id" name="check" class="mt-0.5 text-accent-text" />
        </button>
      </div>

      <p class="mt-3 text-xs text-foreground-subtle prose-fa">{{ t('level.note') }}</p>

      <div class="mt-4 flex justify-end gap-2">
        <button
          type="button"
          class="rounded-lg border border-border px-3.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-accent/40"
          @click="emit('close')"
        >
          {{ t('common.close') }}
        </button>
        <button
          type="button"
          class="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
          @click="emit('select', selected)"
        >
          {{ t('level.start') }}
        </button>
      </div>
    </div>
  </div>
</template>
