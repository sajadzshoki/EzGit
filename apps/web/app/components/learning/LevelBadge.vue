<script setup lang="ts">
/** LevelBadge — user level pill (Beginner/Intermediate/Advanced). */
import BaseBadge from '~/components/ui/BaseBadge.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

withDefaults(
  defineProps<{ level: 'beginner' | 'intermediate' | 'advanced'; withIcon?: boolean }>(),
  {
    withIcon: false,
  },
);

const { t } = useAppLocale();
const labelKeys = {
  beginner: 'level.beginner',
  intermediate: 'level.intermediate',
  advanced: 'level.advanced',
} as const;
</script>

<template>
  <BaseBadge variant="accent" dot>
    <IconBase v-if="withIcon" name="bars" :size="12" />
    {{ t(labelKeys[level]) }}
  </BaseBadge>
</template>
