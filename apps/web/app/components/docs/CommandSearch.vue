<script setup lang="ts">
/** CommandSearch — search box for the command catalog. */
import BaseInput from '~/components/ui/BaseInput.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

defineProps<{ modelValue: string }>();
defineEmits<{ 'update:modelValue': [value: string] }>();

const { t } = useAppLocale();
</script>

<template>
  <BaseInput
    :model-value="modelValue"
    :placeholder="t('docs.searchPlaceholder')"
    :aria-label="t('docs.searchPlaceholder')"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #icon>
      <IconBase name="search" :size="16" />
    </template>
  </BaseInput>
</template>
