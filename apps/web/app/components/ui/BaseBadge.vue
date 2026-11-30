<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    variant?: 'accent' | 'success' | 'neutral' | 'warning' | 'danger';
    dot?: boolean;
  }>(),
  { variant: 'neutral', dot: false },
);

const classes = computed(() => {
  const variants = {
    accent: 'bg-accent-soft text-accent-text',
    success: 'bg-success-soft text-success-text',
    neutral: 'bg-surface-sunken text-foreground-muted',
    warning: 'bg-warning-soft text-warning-text',
    danger: 'bg-danger-soft text-danger-text',
  };
  return [
    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
    variants[props.variant],
  ];
});
</script>

<template>
  <span :class="classes">
    <span v-if="dot" class="size-1.5 rounded-full bg-current" />
    <slot />
  </span>
</template>
