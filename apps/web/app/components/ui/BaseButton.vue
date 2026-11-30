<script setup lang="ts">
/**
 * BaseButton — semantic token-driven button.
 * variants: primary (accent), secondary (surface), ghost, danger.
 */
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md';
    disabled?: boolean;
    block?: boolean;
    type?: 'button' | 'submit';
  }>(),
  { variant: 'secondary', size: 'md', disabled: false, block: false, type: 'button' },
);

const classes = computed(() => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors select-none';
  const size = props.size === 'sm' ? 'px-3.5 py-1.5 text-sm' : 'px-5 py-2.5 text-base';
  const variant = {
    primary: 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-active shadow-sm',
    secondary:
      'bg-surface text-foreground border border-border hover:bg-state-hover active:bg-state-active',
    ghost: 'text-foreground-muted hover:bg-state-hover active:bg-state-active',
    danger:
      'bg-danger-soft text-danger-text hover:bg-danger hover:text-on-accent active:bg-danger-text',
  }[props.variant];
  return [
    base,
    size,
    variant,
    props.block ? 'w-full' : '',
    props.disabled ? 'opacity-50 pointer-events-none' : '',
  ];
});
</script>

<template>
  <button :type="type" :class="classes" :disabled="disabled">
    <slot />
  </button>
</template>
