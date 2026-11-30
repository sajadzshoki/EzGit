<script setup lang="ts">
/** ThemeToggle — light/dark switch (works in both directions; RTL-safe). */
import { computed } from 'vue';

import IconBase from '~/components/ui/IconBase.vue';
import { useTheme } from '~/composables/useTheme';

const { theme, toggleTheme } = useTheme();
const icon = computed(() => (theme.value === 'dark' ? 'moon' : 'sun'));
</script>

<template>
  <button
    type="button"
    class="rounded-full border border-border bg-surface p-2 text-foreground-muted shadow-sm transition-colors hover:bg-state-hover hover:text-foreground"
    :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
    @click="toggleTheme"
  >
    <IconBase :name="icon" :size="18" />
  </button>
</template>
