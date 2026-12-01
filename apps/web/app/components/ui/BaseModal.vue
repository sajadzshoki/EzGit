<script setup lang="ts">
/**
 * BaseModal — overlay dialog with keyboard escape, used for confirmations and
 * project details. Teleported to body so layout stacking never clips it.
 */
import { onMounted, onUnmounted } from 'vue';

const props = withDefaults(defineProps<{ title: string; open: boolean; wide?: boolean }>(), {
  wide: false,
});
const emit = defineEmits<{ close: [] }>();

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) emit('close');
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      :aria-label="title"
    >
      <div class="absolute inset-0 bg-overlay" @click="emit('close')" />
      <div
        class="relative w-full rounded-xl border border-border bg-surface-elevated p-5 shadow-lg"
        :class="wide ? 'max-w-xl' : 'max-w-md'"
      >
        <div class="mb-4 flex items-start justify-between gap-4">
          <h2 class="text-xl font-semibold text-foreground">{{ title }}</h2>
          <button
            type="button"
            class="rounded-md p-1 text-foreground-muted hover:bg-state-hover hover:text-foreground"
            aria-label="Close dialog"
            @click="emit('close')"
          >
            ✕
          </button>
        </div>
        <slot />
      </div>
    </div>
  </Teleport>
</template>
