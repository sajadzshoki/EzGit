<script setup lang="ts">
/**
 * Learning Workspace (Reference A): lesson steps card + Learn/Visualize/Details
 * detail card. Terminal sits in the layout below.
 */
import { computed } from 'vue';

import LessonDetailCard from '~/components/learning/LessonDetailCard.vue';
import LessonStepsCard from '~/components/learning/LessonStepsCard.vue';
import { useDocsPanel } from '~/composables/useSidebar';
import { useLearningStore } from '~/stores/learning.store';
import { useTerminalStore } from '~/stores/terminal.store';
import { useDocsStore } from '~/stores/docs.store';

const learning = useLearningStore();
const terminal = useTerminalStore();
const docs = useDocsStore();
const docsPanel = useDocsPanel();

const lesson = computed(() => learning.currentLesson());

function runCommand(command: string) {
  terminal.execute(command);
}

function selectCommand(id: string) {
  docs.selectCommand(id);
  docsPanel.openPanel();
}
</script>

<template>
  <div class="grid h-full grid-cols-1 gap-5 xl:grid-cols-2">
    <LessonStepsCard :lesson="lesson" />
    <LessonDetailCard @run-command="runCommand" @select-command="selectCommand" />
  </div>
</template>
