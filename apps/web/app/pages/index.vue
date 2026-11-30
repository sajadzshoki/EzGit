<script setup lang="ts">
/**
 * Main Learning Dashboard (Reference B): hero + repository summary.
 * The Git Commands panel lives in the right rail (layout/default.vue).
 */
import DashboardHero from '~/components/learning/DashboardHero.vue';
import RepositorySummary from '~/components/learning/RepositorySummary.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';

const { t } = useAppLocale();
const learning = useLearningStore();
const router = useRouter();

function startLearning() {
  learning.selectLesson('first-commit');
  void router.push('/learn');
}
</script>

<template>
  <div>
    <DashboardHero @start="startLearning" />
    <RepositorySummary />
  </div>
</template>
