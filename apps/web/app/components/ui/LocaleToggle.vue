<script setup lang="ts">
/** LocaleToggle — English ⇄ Persian switch (updates dir and fonts too). */
import BaseButton from '~/components/ui/BaseButton.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const { locale, setLocale } = useAppLocale();

function toggle() {
  void setLocale(locale.value === 'en' ? 'fa' : 'en');
}
</script>

<template>
  <BaseButton variant="secondary" size="sm" @click="toggle">
    {{ locale === 'en' ? 'فارسی' : 'English' }}
  </BaseButton>
</template>
