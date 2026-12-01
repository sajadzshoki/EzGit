<script setup lang="ts">
/**
 * ConfirmModal — destructive-action confirmation (delete / reset projects).
 * Matches PRD J4: destructive actions require explicit, explained confirmation.
 */
import BaseButton from '~/components/ui/BaseButton.vue';
import BaseModal from '~/components/ui/BaseModal.vue';

withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    body: string;
    confirmLabel: string;
    danger?: boolean;
  }>(),
  { danger: false },
);
const emit = defineEmits<{ confirm: []; cancel: [] }>();
</script>

<template>
  <BaseModal :title="title" :open="open" @close="emit('cancel')">
    <p class="mb-6 text-base leading-relaxed text-foreground-muted">{{ body }}</p>
    <slot />
    <div class="flex justify-end gap-3">
      <BaseButton variant="secondary" @click="emit('cancel')">Cancel</BaseButton>
      <BaseButton :variant="danger ? 'danger' : 'primary'" @click="emit('confirm')">
        {{ confirmLabel }}
      </BaseButton>
    </div>
  </BaseModal>
</template>
