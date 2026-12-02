<script setup lang="ts">
/**
 * Learning Workspace (Reference A): lesson steps card + Learn/Visualize/Details
 * detail card. Terminal sits in the layout below. First entry shows level
 * onboarding (task §2); exercises validate against the active project's real
 * repository state (task §7).
 */
import { computed, onMounted, ref } from 'vue';

import type { ExerciseValidationResult } from '@ezgit/shared-types';

import LevelSelectModal from '~/components/learning/LevelSelectModal.vue';
import LessonDetailCard from '~/components/learning/LessonDetailCard.vue';
import LessonStepsCard from '~/components/learning/LessonStepsCard.vue';
import ProgressBar from '~/components/ui/ProgressBar.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useDocsPanel } from '~/composables/useSidebar';
import { useLearningStore } from '~/stores/learning.store';
import { useTerminalStore } from '~/stores/terminal.store';
import { useDocsStore } from '~/stores/docs.store';
import { useProjectsStore } from '~/stores/projects.store';

const learning = useLearningStore();
const terminal = useTerminalStore();
const docs = useDocsStore();
const projects = useProjectsStore();
const docsPanel = useDocsPanel();
const { t } = useAppLocale();

const lesson = computed(() => learning.currentLesson());
const progressPercent = computed(() => learning.progressPercent.value);
const projectId = computed(() => projects.state.activeProjectId ?? undefined);
const showLevelModal = ref(false);
const validationResults = ref<Record<string, ExerciseValidationResult>>({});

onMounted(async () => {
  await learning.loadProgress().catch(() => undefined);
  showLevelModal.value = !learning.isOnboarded;
});

function runCommand(command: string) {
  terminal.execute(command);
}

function selectCommand(id: string) {
  docs.selectCommand(id);
  docsPanel.openPanel();
}

async function validateExercise(lessonId: string, exerciseId: string) {
  const currentProjectId = projectId.value;
  if (currentProjectId === undefined) return;
  const result = await learning.validateExercise(lessonId, exerciseId, currentProjectId);
  validationResults.value = { ...validationResults.value, [exerciseId]: result };
}

async function onLevelSelected(level: 'beginner' | 'intermediate' | 'advanced') {
  await learning.chooseLevel(level);
  showLevelModal.value = false;
}
</script>

<template>
  <div class="grid h-full grid-cols-1 gap-5 xl:grid-cols-2">
    <div class="flex h-full flex-col gap-4">
      <!-- What am I learning? How far along am I? (task §9) -->
      <div
        class="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 shadow-xs"
      >
        <div>
          <p class="text-xs text-foreground-subtle">{{ t('learn.progress') }}</p>
          <ProgressBar :value="progressPercent" :max="100" class="mt-1 w-40" />
        </div>
        <button
          type="button"
          class="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground-muted transition-colors hover:border-accent/40"
          @click="showLevelModal = true"
        >
          {{ t('level.change') }}
        </button>
      </div>
      <LessonStepsCard :lesson="lesson" class="min-h-0 flex-1" />
    </div>
    <LessonDetailCard
      :project-id="projectId"
      :validation-results="validationResults"
      @run-command="runCommand"
      @select-command="selectCommand"
      @validate-exercise="validateExercise"
    />
    <LevelSelectModal
      v-if="showLevelModal"
      @close="showLevelModal = false"
      @select="onLevelSelected"
    />
  </div>
</template>
