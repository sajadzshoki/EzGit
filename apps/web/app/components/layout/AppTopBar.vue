<script setup lang="ts">
/**
 * AppTopBar — slim contextual action row above the content area.
 * Mirrors the reference layouts: GitHub action (lesson views), docs toggle,
 * language toggle, theme toggle.
 */
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import LocaleToggle from '~/components/ui/LocaleToggle.vue';
import ThemeToggle from '~/components/ui/ThemeToggle.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectModals } from '~/composables/useProjectModals';
import { useProjectsStore } from '~/stores/projects.store';
import { useDocsPanel, useSidebar } from '~/composables/useSidebar';

withDefaults(defineProps<{ showViewOnGithub?: boolean }>(), { showViewOnGithub: false });

const { t } = useAppLocale();
const sidebar = useSidebar();
const docs = useDocsPanel();
const modals = useProjectModals();
const projects = useProjectsStore();

function viewOnGithub() {
  const active = projects.activeProject();
  if (active !== null) modals.openDetails(active.id);
}
</script>

<template>
  <header
    class="flex h-[var(--layout-header-height)] shrink-0 items-center justify-between gap-3 px-2"
  >
    <button
      type="button"
      class="rounded-md p-2 text-foreground-muted hover:bg-state-hover hover:text-foreground lg:hidden"
      :aria-label="t('sidebar.open')"
      @click="sidebar.openMobile()"
    >
      <IconBase name="panel-left" :size="18" />
    </button>
    <div class="flex-1" />
    <BaseButton v-if="showViewOnGithub" variant="secondary" size="sm" @click="viewOnGithub">
      <IconBase name="github" :size="16" />
      {{ t('github.viewOnGithub') }}
      <IconBase name="external" :size="14" />
    </BaseButton>
    <button
      type="button"
      class="rounded-full border border-border bg-surface p-2 text-foreground-muted shadow-sm transition-colors hover:bg-state-hover hover:text-foreground"
      :aria-label="docs.open.value ? t('docs.hidePanel') : t('docs.showPanel')"
      :title="docs.open.value ? t('docs.hidePanel') : t('docs.showPanel')"
      @click="docs.toggle()"
    >
      <IconBase name="panel-right" :size="18" />
    </button>
    <LocaleToggle />
    <ThemeToggle />
  </header>
</template>
