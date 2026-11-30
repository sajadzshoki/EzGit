<script setup lang="ts">
/**
 * ProjectFilesTab — read-only preview of the active project's mock files.
 * This is NOT a file editor: it exists because the reference terminal panel
 * shows a Project Files tab. Real file access arrives with the engine (P3).
 */
import { computed } from 'vue';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useTerminalStore } from '~/stores/terminal.store';

const { t } = useAppLocale();
const store = useTerminalStore();

const files = computed(() => store.repoState().files);

const statusVariant = (status: string) =>
  status === 'clean' ? 'neutral' : status === 'staged' ? 'success' : 'warning';
</script>

<template>
  <div class="h-full overflow-y-auto scroll-panel p-4 terminal-ltr">
    <div class="flex flex-col gap-1.5">
      <div
        v-for="file in files"
        :key="file.name"
        class="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-white/5"
      >
        <IconBase name="file" :size="16" class="text-terminal-muted" />
        <code class="flex-1 font-mono text-sm text-terminal-fg">{{ file.name }}</code>
        <BaseBadge :variant="statusVariant(file.status)">{{ file.status }}</BaseBadge>
      </div>
    </div>
    <p class="mt-4 text-xs text-terminal-muted">{{ t('terminal.filesNote') }}</p>
  </div>
</template>
