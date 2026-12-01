<script setup lang="ts">
/** BaseInput — token-styled text input with leading icon slot. */
defineProps<{ modelValue: string; placeholder?: string; ariaLabel?: string }>();
defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<template>
  <div
    class="flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 transition-colors focus-within:border-accent"
  >
    <span v-if="$slots.icon" class="text-foreground-subtle"><slot name="icon" /></span>
    <input
      :value="modelValue"
      :placeholder="placeholder"
      :aria-label="ariaLabel ?? placeholder"
      dir="auto"
      class="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground-subtle"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <button
      v-if="modelValue !== ''"
      type="button"
      class="text-foreground-subtle hover:text-foreground"
      aria-label="Clear search"
      @click="$emit('update:modelValue', '')"
    >
      <slot name="clear-icon">✕</slot>
    </button>
  </div>
</template>
