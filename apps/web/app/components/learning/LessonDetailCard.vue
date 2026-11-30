<script setup lang="ts">
/**
 * LessonDetailCard — right card of the lesson workspace (Reference A):
 * Learn / Visualize / Details tabs.
 */
import { ref } from 'vue';

import IconBase from '~/components/ui/IconBase.vue';
import type { IconName } from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

import LessonDetailsTab from './LessonDetailsTab.vue';
import LessonLearnTab from './LessonLearnTab.vue';
import LessonVisualizeTab from './LessonVisualizeTab.vue';

defineEmits<{ runCommand: [command: string]; selectCommand: [id: string] }>();

const { t } = useAppLocale();

type Tab = 'learn' | 'visualize' | 'details';
const tab = ref<Tab>('learn');

const tabs: { key: Tab; labelKey: string; icon: IconName }[] = [
  { key: 'learn', labelKey: 'lesson.tabLearn', icon: 'book-open' },
  { key: 'visualize', labelKey: 'lesson.tabVisualize', icon: 'branch' },
  { key: 'details', labelKey: 'lesson.tabDetails', icon: 'info' },
];
</script>

<template>
  <div class="flex h-full flex-col rounded-xl border border-border bg-surface shadow-sm">
    <div class="flex border-b border-border px-6">
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        class="flex items-center gap-2 border-b-2 px-5 pb-4 pt-5 text-base font-semibold transition-colors"
        :class="
          tab === item.key
            ? 'border-accent text-accent-text'
            : 'border-transparent text-foreground-muted hover:text-foreground'
        "
        @click="tab = item.key"
      >
        <IconBase :name="item.icon" :size="18" />
        {{ t(item.labelKey) }}
      </button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto scroll-panel p-6">
      <LessonLearnTab
        v-if="tab === 'learn'"
        @run-command="(command) => $emit('runCommand', command)"
      />
      <LessonVisualizeTab v-else-if="tab === 'visualize'" />
      <LessonDetailsTab v-else @select-command="(id) => $emit('selectCommand', id)" />
    </div>
  </div>
</template>
