<script setup lang="ts">
/**
 * UserCard — sidebar account section with a small working menu:
 * theme switch, language switch, and a mock sign-out notice.
 */
import { ref } from 'vue';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseModal from '~/components/ui/BaseModal.vue';
import IconBase from '~/components/ui/IconBase.vue';
import LocaleToggle from '~/components/ui/LocaleToggle.vue';
import ThemeToggle from '~/components/ui/ThemeToggle.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const { t } = useAppLocale();
const menuOpen = ref(false);
const signOutNotice = ref(false);
</script>

<template>
  <div class="relative">
    <button
      type="button"
      class="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-start transition-colors hover:bg-state-hover"
      :aria-expanded="menuOpen"
      @click="menuOpen = !menuOpen"
    >
      <span
        class="flex size-8 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-text"
      >
        SA
      </span>
      <span class="flex-1 truncate text-sm font-semibold text-foreground">Sajad</span>
      <IconBase name="chevron-down" :size="15" class="text-foreground-muted" />
    </button>

    <div
      v-if="menuOpen"
      class="absolute bottom-full z-20 mb-2 w-full rounded-md border border-border bg-surface-elevated p-2.5 shadow-md"
    >
      <div class="mb-3 flex items-center justify-between gap-2">
        <span class="text-sm text-foreground-muted">{{ t('user.language') }}</span>
        <LocaleToggle />
      </div>
      <div class="mb-3 flex items-center justify-between gap-2">
        <span class="text-sm text-foreground-muted">{{ t('user.theme') }}</span>
        <ThemeToggle />
      </div>
      <button
        type="button"
        class="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-danger-text hover:bg-danger-soft"
        @click="
          menuOpen = false;
          signOutNotice = true;
        "
      >
        <IconBase name="sign-out" :size="16" />
        {{ t('user.signOut') }}
      </button>
    </div>

    <BaseModal :title="t('user.signOut')" :open="signOutNotice" @close="signOutNotice = false">
      <p class="mb-4 text-sm text-foreground-muted">{{ t('user.signOutNotice') }}</p>
    </BaseModal>
  </div>
</template>
