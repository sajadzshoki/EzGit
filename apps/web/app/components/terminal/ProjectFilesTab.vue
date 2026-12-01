<script setup lang="ts">
/**
 * Project FilesTab — read-only file tree + content preview of the sandbox
 * workspace (docs/GIT-ENGINE.md §7: minimal, NOT a code editor). Refreshes
 * after execution and after resets (watch on the terminal store ticks).
 */
import { computed, ref, watch } from 'vue';

import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectFilesStore } from '~/stores/project-files.store';
import { useProjectsStore } from '~/stores/projects.store';
import { useTerminalStore } from '~/stores/terminal.store';

const { t } = useAppLocale();
const files = useProjectFilesStore();
const terminal = useTerminalStore();
const projects = useProjectsStore();

const loadedFor = ref<string | null>(null);

const activeProjectId = computed(() => projects.state.activeProjectId);

// Load when a project becomes active; refresh after runs complete and resets.
watch(
  activeProjectId,
  (id) => {
    if (id !== null && id !== loadedFor.value) {
      loadedFor.value = id;
      void files.load(id);
    }
  },
  { immediate: true },
);
watch(
  () => terminal.state.status,
  (status) => {
    if (status === 'ready') void files.refresh();
  },
);
watch(
  () => terminal.state.resetTick,
  () => void files.refresh(),
);

function indent(node: { path: string }): string {
  const depth = node.path.split('/').length - 1;
  return `padding-left: ${0.75 + depth * 0.75}rem`;
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col text-xs">
    <div class="flex items-center justify-between border-b border-terminal-border px-3 py-1.5">
      <span class="font-medium text-terminal-fg">{{ t('terminal.projectFiles') }}</span>
      <button
        type="button"
        class="rounded px-2 py-0.5 text-terminal-muted transition-colors hover:bg-white/5 hover:text-terminal-fg"
        @click="void files.refresh()"
      >
        {{ t('terminal.refreshFiles') }}
      </button>
    </div>

    <div v-if="files.state.loading" class="px-3 py-2 text-terminal-muted">
      {{ t('terminal.filesLoading') }}
    </div>
    <div v-else-if="files.state.error" class="px-3 py-2 text-red-400">
      {{ files.state.error }}
    </div>

    <div v-else class="flex min-h-0 flex-1">
      <!-- Tree -->
      <ul class="w-56 shrink-0 overflow-y-auto border-r border-terminal-border py-1">
        <li v-for="node in files.state.nodes" :key="node.path">
          <button
            type="button"
            class="flex w-full items-center gap-1.5 py-0.5 pr-2 text-left transition-colors"
            :class="
              files.state.selectedPath === node.path
                ? 'bg-white/10 text-terminal-fg'
                : 'text-terminal-muted hover:bg-white/5 hover:text-terminal-fg'
            "
            :style="indent(node)"
            @click="void files.select(node.type === 'file' ? node.path : null)"
          >
            <span aria-hidden="true">{{ node.type === 'dir' ? '▸' : '·' }}</span>
            <span class="truncate">{{ node.name }}</span>
          </button>
        </li>
        <li v-if="files.state.nodes.length === 0" class="px-3 py-2 text-terminal-muted">
          {{ t('terminal.filesEmpty') }}
        </li>
      </ul>

      <!-- Preview (read-only) -->
      <div class="min-w-0 flex-1 overflow-y-auto p-3">
        <template v-if="files.state.preview !== null">
          <p class="mb-2 truncate font-medium text-terminal-fg">
            {{ files.state.preview.path }}
          </p>
          <pre
            class="whitespace-pre-wrap rounded-md bg-black/20 p-3 font-mono text-[11px] leading-relaxed text-terminal-fg"
            >{{ files.state.preview.content }}</pre>
          <p v-if="files.state.preview.truncated" class="mt-1 text-terminal-muted">
            {{ t('terminal.fileTruncated') }}
          </p>
        </template>
        <p v-else class="text-terminal-muted">{{ t('terminal.selectFile') }}</p>
      </div>
    </div>
  </div>
</template>
