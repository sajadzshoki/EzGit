<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{ value: number; max: number; showLabel?: boolean; label?: string }>(),
  { showLabel: false, label: 'progress' },
);

const percent = computed(() =>
  props.max === 0 ? 0 : Math.min(100, Math.round((props.value / props.max) * 100)),
);
</script>

<template>
  <div class="flex items-center gap-2.5">
    <div
      class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken"
      role="progressbar"
      :aria-label="label"
      :aria-valuenow="value"
      :aria-valuemax="max"
      :aria-valuetext="`${percent}%`"
    >
      <div class="h-full rounded-full bg-accent transition-all" :style="{ width: `${percent}%` }" />
    </div>
    <!-- dir="ltr": numeric fractions must never bidi-reorder in RTL locales. -->
    <span v-if="showLabel" dir="ltr" class="text-xs font-medium text-foreground-muted tabular-nums">
      {{ value }} / {{ max }}
    </span>
  </div>
</template>
