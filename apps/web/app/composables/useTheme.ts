/**
 * Theme controller — light/dark switching with persistence and pre-paint init
 * (the inline script in nuxt.config.ts applies the same key before hydration).
 */

import { ref, watch } from 'vue';

import type { ResolvedTheme } from '@ezgit/shared-types';

const STORAGE_KEY = 'ezgit-theme';

function readStoredTheme(): ResolvedTheme | null {
  // Storage access can throw in sandboxed/iframed contexts — never crash boot.
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === 'dark' || raw === 'light' ? raw : null;
  } catch {
    return null;
  }
}

function systemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Applies the theme attribute to <html> (tokens.css keys off [data-theme]). */
export function applyTheme(theme: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
}

const theme = ref<ResolvedTheme>(readStoredTheme() ?? systemTheme());

watch(
  theme,
  (value) => {
    applyTheme(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* storage unavailable — theme still applies for this session */
    }
  },
  { flush: 'sync' },
);

export function useTheme() {
  return {
    theme,
    toggleTheme() {
      theme.value = theme.value === 'dark' ? 'light' : 'dark';
    },
    /** Call once from app.vue after hydration. */
    initTheme() {
      applyTheme(theme.value);
    },
  };
}
