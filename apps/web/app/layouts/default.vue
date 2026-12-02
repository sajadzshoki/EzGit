<script setup lang="ts">
/**
 * Default layout — the application shell shared by all views:
 * sidebar | (top bar + page) + docs rail | terminal | project modals.
 * Layout structure: docs/FRONTEND.md §Layout.
 */
import { watch } from 'vue';
import { useRoute } from 'vue-router';

import DocsPanel from '~/components/docs/DocsPanel.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import AppSidebar from '~/components/layout/AppSidebar.vue';
import AppTopBar from '~/components/layout/AppTopBar.vue';
import ProjectModals from '~/components/projects/ProjectModals.vue';
import TerminalPanel from '~/components/terminal/TerminalPanel.vue';
import { useLearningStore } from '~/stores/learning.store';
import { useDocsPanel, useSidebar } from '~/composables/useSidebar';

const route = useRoute();
const sidebar = useSidebar();
const docsPanel = useDocsPanel();
const learning = useLearningStore();
const { t } = useAppLocale();
const router = useRouter();

// Route defaults for the docs rail: shown on the dashboard, hidden elsewhere
// until the user toggles it (every toggle is live — no decorative controls).
watch(
  () => route.path,
  (path) => {
    if (path === '/') docsPanel.openPanel();
    else docsPanel.close();
  },
  { immediate: true },
);

function openLesson(id: string) {
  learning.selectLesson(id);
  void router.push('/learn');
}
</script>

<template>
  <div class="flex h-screen overflow-hidden bg-background">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:text-white"
    >
      {{ t('common.skipToContent') }}
    </a>
    <AppSidebar />

    <div class="flex min-w-0 flex-1 flex-col">
      <AppTopBar :show-view-on-github="route.path.startsWith('/learn')" />

      <div class="flex min-h-0 flex-1 gap-5 px-4">
        <main id="main-content" class="min-w-0 flex-1 overflow-y-auto scroll-panel pb-4">
          <slot />
        </main>

        <aside
          v-if="docsPanel.open.value && route.path !== '/documentation'"
          class="hidden w-[var(--layout-docs-panel-width)] shrink-0 xl:block"
        >
          <DocsPanel class="h-full" closable @close="docsPanel.close()" @open-lesson="openLesson" />
        </aside>
      </div>

      <TerminalPanel />
    </div>

    <ProjectModals />
  </div>
</template>
