<script setup lang="ts">
/**
 * UserCard — sidebar account section backed by the auth store: real display
 * name/avatar, sign-out (session), theme and language switches.
 */
import { computed, ref } from 'vue';

import BaseModal from '~/components/ui/BaseModal.vue';
import IconBase from '~/components/ui/IconBase.vue';
import LocaleToggle from '~/components/ui/LocaleToggle.vue';
import ThemeToggle from '~/components/ui/ThemeToggle.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useAuthStore } from '~/stores/auth.store';

const { t } = useAppLocale();
const auth = useAuthStore();
const menuOpen = ref(false);
const signOutNotice = ref(false);

const displayName = computed(() => auth.state.user?.displayName ?? t('user.guest'));
const initials = computed(() =>
  displayName.value
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase(),
);

async function signOut() {
  menuOpen.value = false;
  await auth.signOut();
  signOutNotice.value = true;
}
</script>

<template>
  <div class="relative">
    <button
      type="button"
      class="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-start transition-colors hover:bg-state-hover"
      :aria-expanded="menuOpen"
      @click="menuOpen = !menuOpen"
    >
      <img
        v-if="auth.state.user?.avatarUrl"
        :src="auth.state.user.avatarUrl"
        alt=""
        class="size-8 rounded-full object-cover"
      />
      <span
        v-else
        class="flex size-8 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-text"
      >
        {{ initials }}
      </span>
      <span class="flex-1 truncate text-sm font-semibold text-foreground">{{ displayName }}</span>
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
        v-if="auth.state.signedIn"
        type="button"
        class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-state-danger hover:bg-state-hover"
        @click="signOut"
      >
        <IconBase name="sign-out" :size="15" />
        {{ t('user.signOut') }}
      </button>
      <button
        v-else
        type="button"
        class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-accent-text hover:bg-state-hover"
        @click="((menuOpen = false), auth.connect())"
      >
        <IconBase name="github" :size="15" />
        {{ t('github.signIn') }}
      </button>
    </div>

    <BaseModal :title="t('user.signOut')" :open="signOutNotice" @close="signOutNotice = false">
      <p class="mb-4 text-sm text-foreground-muted">{{ t('user.signOutNotice') }}</p>
      <button
        type="button"
        class="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-state-hover"
        @click="signOutNotice = false"
      >
        {{ t('common.close') }}
      </button>
    </BaseModal>
  </div>
</template>
