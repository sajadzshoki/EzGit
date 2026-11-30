<script setup lang="ts">
withDefaults(defineProps<{ padded?: boolean; elevated?: boolean }>(), {
  padded: true,
  elevated: false,
});
</script>

<template>
  <div
    class="rounded-xl border border-border bg-surface shadow-sm"
    :class="[padded ? 'p-6' : '', elevated ? 'shadow-md' : '']"
  >
    <slot />
  </div>
</template>
