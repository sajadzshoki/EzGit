<script setup lang="ts">
/**
 * DashboardHero — welcome section (dashboard reference): level, progress,
 * headline, Start Learning CTA, and the decorative hero illustration.
 */
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import ProgressBar from '~/components/ui/ProgressBar.vue';
import { useAppLocale } from '~/composables/useAppLocale';

import LevelBadge from './LevelBadge.vue';

defineEmits<{ start: [] }>();

const { t } = useAppLocale();

// Progress demo: step 1 of lesson 1 is complete (matches the reference "1 / 4").
const completedSteps = 1;
const totalSteps = 4;
const percent = Math.round((completedSteps / totalSteps) * 100);
</script>

<template>
  <section
    class="relative overflow-hidden rounded-xl border border-border bg-surface p-6 shadow-xs lg:p-7"
  >
    <div class="relative z-10 max-w-md">
      <div class="flex items-center gap-2.5">
        <LevelBadge level="beginner" with-icon />
        <span class="text-xs font-medium text-foreground-muted">
          • {{ t('hero.percentComplete', { percent }) }}
        </span>
      </div>

      <h1 class="mt-3 text-4xl font-bold tracking-tight text-foreground">
        {{ t('hero.welcome') }} <span class="text-accent-text">EZgit!</span>
      </h1>
      <p class="mt-2.5 text-base text-foreground-muted prose-fa">{{ t('hero.subtitle') }}</p>

      <div class="mt-3.5 max-w-52">
        <ProgressBar :value="completedSteps" :max="totalSteps" />
      </div>

      <BaseButton class="mt-5" variant="primary" size="md" @click="$emit('start')">
        {{ t('hero.startLearning') }}
        <IconBase name="arrow-right" :size="18" class="rtl:rotate-180" />
      </BaseButton>
    </div>

    <!-- Decorative illustration (token colors only) -->
    <div
      class="pointer-events-none absolute inset-y-0 end-0 hidden w-[38%] items-center justify-center lg:flex"
    >
      <div class="absolute h-52 w-52 rounded-full bg-accent-soft" />
      <div class="relative rounded-xl bg-terminal p-4 shadow-md terminal-ltr">
        <div class="mb-2.5 flex gap-1.5">
          <span class="size-2.5 rounded-full bg-danger" />
          <span class="size-2.5 rounded-full bg-warning" />
          <span class="size-2.5 rounded-full bg-success" />
        </div>
        <div class="font-mono text-xs text-terminal-fg">
          <span class="text-terminal-prompt">&gt;_</span> git commit -m "learn"
        </div>
        <div
          class="absolute -bottom-4 -end-4 flex size-14 items-center justify-center rounded-xl bg-accent text-on-accent shadow-md"
        >
          <IconBase name="branch" :size="26" />
        </div>
      </div>
    </div>
  </section>
</template>
