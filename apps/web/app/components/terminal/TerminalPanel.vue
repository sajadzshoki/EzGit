<script setup lang="ts">
/**
 * TerminalPanel — bottom terminal chrome: tabs (Terminal / Project Files),
 * live connection status, Reset Project (confirmed, safe local recovery),
 * Clear, expand/collapse. Phase 3: real sandbox sessions
 * (docs/GIT-ENGINE.md §5–§8) behind the same layout.
 */
import { computed, ref, watch } from 'vue';

import ConfirmModal from '~/components/ui/ConfirmModal.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useTerminalUi } from '~/composables/useSidebar';
import { useProjectsStore } from '~/stores/projects.store';
import { useTerminalStore } from '~/stores/terminal.store';

import ProjectFilesTab from './ProjectFilesTab.vue';
import TerminalScreen from './TerminalScreen.vue';

const { t } = useAppLocale();
const ui = useTerminalUi();
const store = useTerminalStore();
const projects = useProjectsStore();

// The terminal session follows the active project (isolated sandbox per
// project — docs/GIT-ENGINE.md §3).
watch(
  () => projects.state.activeProjectId,
  (id) => {
    if (id !== null) store.connectFor(id);
  },
  { immediate: true },
);

const connectionLabel = computed(() => {
  switch (store.state.connection) {
    case 'connected':
      return t('terminal.ready');
    case 'connecting':
      return t('terminal.connecting');
    case 'reconnecting':
      return t('terminal.reconnecting');
    case 'failed':
      return t('terminal.offline');
    default:
      return t('terminal.idle');
  }
});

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
    :style="ui.collapsed.value ? { height: 'auto' } : heightStyle"
    aria-label="Terminal"
  >
    <!-- Chrome -->
    <div
      class="flex items-center justify-between border-b border-terminal-border px-3.5"
      :class="ui.collapsed.value ? '' : 'py-2'"
    >
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="flex items-center gap-2 border-b-2 px-2 pb-1.5 pt-0.5 text-sm font-medium"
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
            <span
              class="size-1.5 rounded-full"
              :class="
                store.state.connection === 'connected'
                  ? 'bg-terminal-prompt'
                  : store.state.connection === 'failed'
                    ? 'bg-red-400'
                    : 'bg-amber-400'
              "
            />
            {{ connectionLabel }}
          </span>
        </button>
        <button
          type="button"
          class="flex items-center gap-2 border-b-2 px-2 pb-1.5 pt-0.5 text-sm font-medium"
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
          class="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-terminal-muted transition-colors hover:bg-white/5 hover:text-terminal-fg"
          @click="confirmReset = true"
        >
          <IconBase name="refresh" :size="15" />
          {{ t('terminal.resetProject') }}
        </button>
        <span class="text-terminal-border">|</span>
        <button
          type="button"
          class="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-terminal-muted transition-colors hover:bg-white/5 hover:text-terminal-fg"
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
