<script setup lang="ts">
/**
 * GitHubCard — sidebar connection status (mock in Phase 1).
 * Real GitHub connection flows arrive in Phase 2 (docs/GITHUB-INTEGRATION.md).
 */
import BaseBadge from '~/components/ui/BaseBadge.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { MOCK_GITHUB_CONNECTION } from '~/data/mock-projects';
import { useAppLocale } from '~/composables/useAppLocale';

const { t } = useAppLocale();
defineEmits<{ manage: [] }>();
</script>

<template>
  <div class="rounded-xl border border-border bg-surface p-4 shadow-sm">
    <div class="flex items-center gap-3">
      <span
        class="flex size-10 items-center justify-center rounded-full bg-surface-sunken text-foreground"
      >
        <IconBase name="github" :size="20" />
      </span>
      <div class="min-w-0">
        <p class="text-xs font-semibold leading-snug text-foreground">
          {{ t('github.connected') }}
        </p>
        <p class="truncate text-sm text-foreground-muted">@{{ MOCK_GITHUB_CONNECTION.login }}</p>
      </div>
    </div>
    <button
      type="button"
      class="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent-text hover:underline"
      @click="$emit('manage')"
    >
      {{ t('github.manage') }}
      <IconBase name="external" :size="14" />
    </button>
  </div>
</template>
