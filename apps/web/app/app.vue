<script setup lang="ts">
/**
 * App root — one-time sync of theme + locale attributes on <html>.
 */
import { useTheme } from '~/composables/useTheme';
import { initLocaleSync } from '~/composables/useAppLocale';

const { initTheme } = useTheme();
initTheme();
initLocaleSync();
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
