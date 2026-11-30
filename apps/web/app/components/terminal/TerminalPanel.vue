<script setup lang="ts">
/**
 * TerminalPanel — bottom terminal chrome: tabs (Terminal / Project Files),
 * status, Reset Project (confirmed), Clear, expand/collapse.
 * The execution layer is fully mocked in Phase 1 (never claims real Git work).
 */
import { computed, ref } from 'vue';

import ConfirmModal from '~/components/ui/ConfirmModal.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useTerminalUi } from '~/composables/useSidebar';
import { useTerminalStore } from '~/stores/terminal.store';

import ProjectFilesTab from './ProjectFilesTab.vue';
import TerminalScreen from './TerminalScreen.vue';

const { t } = useAppLocale();
const ui = useTerminalUi();
const store = useTerminalStore();

type Tab = 'terminal' | 'files';
const tab = ref<Tab>('terminal');
const tall = ref(false);
const confirmReset = ref(false);

const heightStyle = computed(() => ({
  height: tall.value
    ? 'calc(var(--layout-terminal-height) * 1.75)'
    : 'var(--layout-terminal-height)',
}));

function runReset() {
  store.resetProject();
  confirmReset.value = false;
}
</script>

<template>
  <section
    class="mx-4 mb-4 flex shrink-0 flex-col overflow-hidden rounded-xl border border-terminal-border bg-terminal shadow-md"
    :class="ui.collapsed.value ? '' : ''"
    :style="ui.collapsed.value ? { height: 'auto' } : heightStyle"
    aria-label="Terminal"
  >
    <!-- Chrome -->
    <div
      class="flex items-center justify-between border-b border-terminal-border px-4"
      :class="ui.collapsed.value ? '' : 'py-2.5'"
    >
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="flex items-center gap-2 border-b-2 px-2 pb-2 pt-1 text-sm font-semibold"
          :class="
            tab === 'terminal'
              ? 'border-terminal-prompt text-terminal-prompt'
              : 'border-transparent text-terminal-muted hover:text-terminal-fg'
          "
          @click="
            tab = 'terminal';
            ui.collapsed.value = false;
          "
        >
          <IconBase name="terminal" :size="16" />
          {{ t('terminal.title') }}
          <span
            v-if="!ui.collapsed.value"
            class="flex items-center gap-1 text-xs text-terminal-muted"
          >
            <span class="size-1.5 rounded-full bg-terminal-prompt" />
            {{ t('terminal.ready') }}
          </span>
        </button>
        <button
          type="button"
          class="flex items-center gap-2 border-b-2 px-2 pb-2 pt-1 text-sm font-semibold"
          :class="
            tab === 'files'
              ? 'border-terminal-prompt text-terminal-prompt'
              : 'border-transparent text-terminal-muted hover:text-terminal-fg'
          "
          @click="
            tab = 'files';
            ui.collapsed.value = false;
          "
        >
          <IconBase name="folder" :size="16" />
          {{ t('terminal.projectFiles') }}
        </button>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-terminal-muted transition-colors hover:bg-white/5 hover:text-terminal-fg"
          @click="confirmReset = true"
        >
          <IconBase name="refresh" :size="15" />
          {{ t('terminal.resetProject') }}
        </button>
        <span class="text-terminal-border">|</span>
        <button
          type="button"
          class="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-terminal-muted transition-colors hover:bg-white/5 hover:text-terminal-fg"
          @click="store.clear()"
        >
          <IconBase name="trash" :size="15" />
          {{ t('terminal.clear') }}
        </button>
        <button
          type="button"
          class="rounded-md p-1.5 text-terminal-muted transition-colors hover:bg-white/5 hover:text-terminal-fg"
          :aria-label="ui.collapsed.value ? t('terminal.expand') : t('terminal.collapse')"
          @click="ui.toggleCollapsed()"
        >
          <IconBase :name="ui.collapsed.value ? 'maximize' : 'chevron-down'" :size="15" />
        </button>
      </div>
    </div>

    <!-- Body -->
    <div v-if="!ui.collapsed.value" class="min-h-0 flex-1">
      <TerminalScreen v-show="tab === 'terminal'" />
      <ProjectFilesTab v-show="tab === 'files'" />
    </div>

    <ConfirmModal
      :open="confirmReset"
      :title="t('projects.resetTitle', { name: t('terminal.currentProject') })"
      :body="t('projects.resetBody')"
      :confirm-label="t('projects.reset')"
      @confirm="runReset"
      @cancel="confirmReset = false"
    />
  </section>
</template>
