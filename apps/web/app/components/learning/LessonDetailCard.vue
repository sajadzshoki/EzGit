<script setup lang="ts">
/**
 * LessonDetailCard — right card of the lesson workspace (Reference A):
 * Learn / Visualize / Details tabs.
 */
import { ref } from 'vue';

import type { ExerciseValidationResult } from '@ezgit/shared-types';

import IconBase from '~/components/ui/IconBase.vue';
import type { IconName } from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';

import LessonDetailsTab from './LessonDetailsTab.vue';
import LessonLearnTab from './LessonLearnTab.vue';
import LessonVisualizeTab from './LessonVisualizeTab.vue';

defineProps<{
  projectId?: string;
  validationResults?: Record<string, ExerciseValidationResult>;
}>();

defineEmits<{
  runCommand: [command: string];
  selectCommand: [id: string];
  validateExercise: [lessonId: string, exerciseId: string];
}>();

const { t } = useAppLocale();
const learning = useLearningStore();

type Tab = 'learn' | 'visualize' | 'details';
const tab = ref<Tab>('learn');

const tabs: { key: Tab; labelKey: string; icon: IconName }[] = [
  { key: 'learn', labelKey: 'lesson.tabLearn', icon: 'book-open' },
  { key: 'visualize', labelKey: 'lesson.tabVisualize', icon: 'branch' },
  { key: 'details', labelKey: 'lesson.tabDetails', icon: 'info' },
];
</script>

<template>
  <div class="flex h-full flex-col rounded-xl border border-border bg-surface shadow-xs">
    <div class="flex border-b border-border px-5">
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        class="flex items-center gap-2 border-b-2 px-4 pb-3 pt-4 text-sm font-medium transition-colors"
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

    <div class="min-h-0 flex-1 overflow-y-auto scroll-panel p-5">
      <LessonLearnTab
        v-if="tab === 'learn'"
        :lesson="learning.currentLesson()"
        :project-id="projectId"
        :validation-results="validationResults"
        @run-command="(command) => $emit('runCommand', command)"
        @validate-exercise="
          (lessonId, exerciseId) => $emit('validateExercise', lessonId, exerciseId)
        "
      />
      <LessonVisualizeTab v-else-if="tab === 'visualize'" :project-id="projectId" />
      <LessonDetailsTab v-else @select-command="(id) => $emit('selectCommand', id)" />
    </div>
  </div>
</template>
