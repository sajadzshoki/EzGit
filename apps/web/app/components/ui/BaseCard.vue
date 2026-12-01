<script setup lang="ts">
withDefaults(defineProps<{ padded?: boolean; elevated?: boolean }>(), {
  padded: true,
  elevated: false,
});
</script>

<template>
  <div
    class="rounded-xl border border-border bg-surface shadow-xs"
    :class="[padded ? 'p-5' : '', elevated ? 'shadow-sm' : '']"
  >
    <slot />
  </div>
</template>
