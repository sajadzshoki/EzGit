/**
 * Sidebar + panel layout state (collapsed rail, mobile drawer, docs panel).
 * Persistence via localStorage so the layout survives reloads.
 */

import { ref, watch } from 'vue';

function persistedBool(key: string, fallback: boolean): { value: ReturnType<typeof ref<boolean>> } {
  const value = ref(fallback);
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(key);
    if (raw === 'true' || raw === 'false') value.value = raw === 'true';
  }
  watch(value, (v) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, String(v));
  });
  return { value };
}

const sidebarCollapsed = persistedBool('ezgit-sidebar-collapsed', false).value;
const docsPanelOpen = persistedBool('ezgit-docs-panel-open', true).value;
const terminalCollapsed = persistedBool('ezgit-terminal-collapsed', false).value;
const mobileSidebarOpen = ref(false);

export function useSidebar() {
  return {
    collapsed: sidebarCollapsed,
    mobileOpen: mobileSidebarOpen,
    toggleCollapsed() {
      sidebarCollapsed.value = !sidebarCollapsed.value;
    },
    openMobile() {
      mobileSidebarOpen.value = true;
    },
    closeMobile() {
      mobileSidebarOpen.value = false;
    },
  };
}

export function useDocsPanel() {
  return {
    open: docsPanelOpen,
    toggle() {
      docsPanelOpen.value = !docsPanelOpen.value;
    },
    openPanel() {
      docsPanelOpen.value = true;
    },
    close() {
      docsPanelOpen.value = false;
    },
  };
}

export function useTerminalUi() {
  return {
    collapsed: terminalCollapsed,
    toggleCollapsed() {
      terminalCollapsed.value = !terminalCollapsed.value;
    },
  };
}
