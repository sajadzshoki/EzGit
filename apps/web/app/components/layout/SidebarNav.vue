<script setup lang="ts">
/**
 * SidebarNav — the three product destinations (docs/PRD.md §Navigation).
 * Kept minimal on purpose: Learning, Documentation, Playground.
 */
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import IconBase from '~/components/ui/IconBase.vue';
import type { IconName } from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const route = useRoute();
const { t } = useAppLocale();

interface NavItem {
  key: string;
  to: string;
  icon: IconName;
  labelKey: string;
}

const items: NavItem[] = [
  { key: 'learning', to: '/', icon: 'home', labelKey: 'nav.learning' },
  { key: 'documentation', to: '/documentation', icon: 'book-open', labelKey: 'nav.documentation' },
  { key: 'playground', to: '/playground', icon: 'terminal', labelKey: 'nav.playground' },
];

const activeKey = computed(() => {
  if (route.path === '/') return 'learning';
  if (route.path.startsWith('/documentation')) return 'documentation';
  if (route.path.startsWith('/playground')) return 'playground';
  return '';
});
</script>

<template>
  <nav class="flex flex-col gap-1" aria-label="Main navigation">
    <RouterLink
      v-for="item in items"
      :key="item.key"
      :to="item.to"
      class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors"
      :class="
        activeKey === item.key
          ? 'bg-accent-soft text-accent-text'
          : 'text-foreground-muted hover:bg-state-hover hover:text-foreground'
      "
    >
      <IconBase :name="item.icon" :size="18" />
      <span>{{ t(item.labelKey) }}</span>
    </RouterLink>
  </nav>
</template>
