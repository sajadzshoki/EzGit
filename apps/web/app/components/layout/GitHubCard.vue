<script setup lang="ts">
/**
 * GitHubCard — sidebar connection status backed by the auth store
 * (docs/GITHUB-INTEGRATION.md §2). States: connected, needs-reconnect, and a
 * no-GitHub onboarding card that explains GitHub and allows continuing later.
 */
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useAuthStore } from '~/stores/auth.store';

const { t } = useAppLocale();
const auth = useAuthStore();
defineEmits<{ manage: [] }>();

const githubUrl = 'https://github.com';
</script>

<template>
  <div class="rounded-xl border border-border bg-surface p-3 shadow-xs">
    <!-- Connected (healthy) -->
    <template v-if="auth.state.github !== null && !auth.state.github.needsReconnect">
      <div class="flex items-center gap-2.5">
        <span
          class="flex size-9 items-center justify-center rounded-full bg-surface-sunken text-foreground"
        >
          <IconBase name="github" :size="18" />
        </span>
        <div class="min-w-0">
          <p class="text-xs font-semibold leading-snug text-foreground">
            {{ t('github.connected') }}
          </p>
          <p class="truncate text-xs text-foreground-muted">@{{ auth.state.github.login }}</p>
        </div>
      </div>
      <button
        type="button"
        class="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
        @click="$emit('manage')"
      >
        {{ t('github.manage') }}
        <IconBase name="external" :size="14" />
      </button>
    </template>

    <!-- Connected but authorization expired/revoked → reconnect -->
    <template v-else-if="auth.state.github !== null">
      <div class="flex items-center gap-2.5">
        <span
          class="flex size-9 items-center justify-center rounded-full bg-state-warning-soft text-state-warning"
        >
          <IconBase name="github" :size="18" />
        </span>
        <div class="min-w-0">
          <p class="text-xs font-semibold leading-snug text-foreground">
            {{ t('github.reconnectTitle') }}
          </p>
          <p class="truncate text-xs text-foreground-muted">@{{ auth.state.github.login }}</p>
        </div>
      </div>
      <p class="mt-2 text-xs leading-relaxed text-foreground-muted">
        {{ t('github.reconnectNotice') }}
      </p>
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <BaseButton size="sm" variant="primary" @click="auth.connect()">
          {{ t('github.reconnect') }}
        </BaseButton>
        <button
          type="button"
          class="text-xs font-semibold text-foreground-muted hover:underline"
          @click="$emit('manage')"
        >
          {{ t('github.manage') }}
        </button>
      </div>
    </template>

    <!-- Not connected → onboarding (users without GitHub can continue) -->
    <template v-else>
      <div class="flex items-center gap-2.5">
        <span
          class="flex size-9 items-center justify-center rounded-full bg-surface-sunken text-foreground"
        >
          <IconBase name="github" :size="18" />
        </span>
        <div class="min-w-0">
          <p class="text-xs font-semibold leading-snug text-foreground">
            {{ t('github.onboardingTitle') }}
          </p>
          <p class="truncate text-xs text-foreground-muted">{{ t('github.onboardingSub') }}</p>
        </div>
      </div>
      <p class="mt-2 text-xs leading-relaxed text-foreground-muted">
        {{ t('github.whatIsGithub') }}
      </p>
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <BaseButton size="sm" variant="primary" @click="auth.connect()">
          {{ t('github.connect') }}
        </BaseButton>
        <a
          :href="githubUrl"
          target="_blank"
          rel="noreferrer"
          class="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
        >
          {{ t('github.createAccount') }}
          <IconBase name="external" :size="13" />
        </a>
      </div>
      <p class="mt-2 text-xs text-foreground-muted">{{ t('github.continueLater') }}</p>
    </template>
  </div>
</template>
