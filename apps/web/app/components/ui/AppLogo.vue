<script setup lang="ts">
import IconBase from '~/components/ui/IconBase.vue';

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });
</script>

<template>
  <div class="flex items-center gap-2.5">
    <span
      class="flex size-9 items-center justify-center rounded-lg bg-accent text-on-accent shadow-sm"
    >
      <IconBase name="branch" :size="20" />
    </span>
    <span v-if="!compact" class="text-xl font-bold tracking-tight text-foreground">
      EZ<span class="text-accent-text">git</span>
    </span>
  </div>
</template>
