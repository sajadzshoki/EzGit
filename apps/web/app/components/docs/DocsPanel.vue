<script setup lang="ts">
/**
 * DocsPanel — the toggleable right-side documentation panel.
 * Tabs: Git Commands (search + categories + details) | Course | Progress.
 * Reused both as the dashboard right rail and the /documentation page body.
 */
import { computed, ref } from 'vue';

import CommandCategoryList from '~/components/docs/CommandCategoryList.vue';
import CommandSearch from '~/components/docs/CommandSearch.vue';
import DocsCourseTab from '~/components/docs/DocsCourseTab.vue';
import DocsProgressTab from '~/components/docs/DocsProgressTab.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useDocsStore } from '~/stores/docs.store';

const props = withDefaults(defineProps<{ closable?: boolean }>(), { closable: false });
const emit = defineEmits<{ close: []; openLesson: [id: string] }>();

const { t } = useAppLocale();
const docs = useDocsStore();

type Tab = 'commands' | 'course' | 'progress';
const tab = ref<Tab>('commands');

const tabs: { key: Tab; labelKey: string }[] = [
  { key: 'commands', labelKey: 'docs.tabCommands' },
  { key: 'course', labelKey: 'docs.tabCourse' },
  { key: 'progress', labelKey: 'docs.tabProgress' },
];

const query = computed({
  get: () => docs.state.query,
  set: (value: string) => docs.setQuery(value),
});
</script>

<template>
  <section
    class="flex h-full min-h-0 flex-col rounded-xl border border-border bg-surface shadow-xs"
  >
    <!-- Header + tabs -->
    <div class="flex items-center justify-between border-b border-border px-3.5 pt-3.5">
      <div class="flex gap-1">
        <button
          v-for="item in tabs"
          :key="item.key"
          type="button"
          class="border-b-2 px-2.5 pb-2.5 text-sm font-medium transition-colors"
          :class="
            tab === item.key
              ? 'border-accent text-accent-text'
              : 'border-transparent text-foreground-muted hover:text-foreground'
          "
          @click="tab = item.key"
        >
          {{ t(item.labelKey) }}
        </button>
      </div>
      <div class="flex items-center gap-2 pb-2">
        <slot name="header-actions" />
        <button
          v-if="closable"
          type="button"
          class="rounded-md p-1.5 text-foreground-muted hover:bg-state-hover hover:text-foreground"
          :aria-label="t('docs.hidePanel')"
          @click="emit('close')"
        >
          <IconBase name="x" :size="16" />
        </button>
      </div>
    </div>

    <!-- Body -->
    <div class="min-h-0 flex-1 overflow-y-auto scroll-panel p-3">
      <template v-if="tab === 'commands'">
        <CommandSearch v-model="query" />
        <p v-if="docs.isSearching()" class="mt-1.5 text-xs text-foreground-muted">
          {{ t('docs.searchResults', { count: docs.matchCount() }) }}
        </p>
        <CommandCategoryList
          class="mt-1.5"
          :groups="docs.visibleGroups.value"
          :expanded="(category) => docs.isExpanded(category)"
          :selected-command-id="docs.state.selectedCommandId"
          :searching="docs.isSearching()"
          @toggle-category="(category) => docs.toggleCategory(category)"
          @select-command="(id) => docs.selectCommand(id)"
        />
      </template>
      <DocsCourseTab v-else-if="tab === 'course'" @open-lesson="(id) => emit('openLesson', id)" />
      <DocsProgressTab v-else />
    </div>
  </section>
</template>
