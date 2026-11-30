<script setup lang="ts">
/**
 * LessonDetailsTab — documentation entries for the lesson's commands
 * (syntax, what it does, when to use, examples, risks).
 */
import { computed } from 'vue';

import CommandDetails from '~/components/docs/CommandDetails.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useDocsStore } from '~/stores/docs.store';
import { useLearningStore } from '~/stores/learning.store';

const emit = defineEmits<{ selectCommand: [id: string] }>();

const { t } = useAppLocale();
const learning = useLearningStore();
const docs = useDocsStore();

const commands = computed(() => docs.commandsForLessons(learning.currentLesson().commandIds));
</script>

<template>
  <div class="flex flex-col gap-4">
    <CommandDetails
      v-for="command in commands"
      :key="command.id"
      :command="command"
      @select-related="(id) => emit('selectCommand', id)"
    />
    <p v-if="commands.length === 0" class="text-sm text-foreground-muted">
      {{ t('lesson.noCommands') }}
    </p>
  </div>
</template>
