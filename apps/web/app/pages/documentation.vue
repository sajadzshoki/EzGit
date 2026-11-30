<script setup lang="ts">
/**
 * Documentation page — full-width command documentation (the DocsPanel
 * component reused outside the right rail).
 */
import DocsPanel from '~/components/docs/DocsPanel.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useLearningStore } from '~/stores/learning.store';

const { t } = useAppLocale();
const learning = useLearningStore();
const router = useRouter();

function openLesson(id: string) {
  learning.selectLesson(id);
  void router.push('/learn');
}
</script>

<template>
  <div class="h-full">
    <DocsPanel class="h-full" @open-lesson="openLesson" />
  </div>
</template>
