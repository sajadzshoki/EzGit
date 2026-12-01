<script setup lang="ts">
/**
 * AppSidebar — logo, navigation, projects, GitHub status, account.
 * Expanded / collapsed rail on desktop (docs/DESIGN-SYSTEM.md §Layout),
 * overlay drawer on small screens (PRD UI rules).
 */
import { ref } from 'vue';

import AppLogo from '~/components/ui/AppLogo.vue';
import BaseBadge from '~/components/ui/BaseBadge.vue';
import BaseButton from '~/components/ui/BaseButton.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import { useProjectModals } from '~/composables/useProjectModals';
import { useSidebar } from '~/composables/useSidebar';
import { useProjectsStore } from '~/stores/projects.store';

import GitHubCard from './GitHubCard.vue';
import SidebarNav from './SidebarNav.vue';
import UserCard from './UserCard.vue';

const { t } = useAppLocale();
const sidebar = useSidebar();
const modals = useProjectModals();
const projects = useProjectsStore();
const projectsOpen = ref(true);

const githubNotice = ref(false);
</script>

<template>
  <!-- Mobile overlay -->
  <div
    v-if="sidebar.mobileOpen.value"
    class="fixed inset-0 z-30 bg-overlay lg:hidden"
    @click="sidebar.closeMobile()"
  />

  <aside
    class="flex h-full flex-col border-e border-sidebar-border bg-sidebar transition-[width] duration-200"
    :class="[
      sidebar.collapsed.value
        ? 'w-[var(--layout-sidebar-collapsed-width)]'
        : 'w-[var(--layout-sidebar-width)]',
      'max-lg:fixed max-lg:inset-y-0 max-lg:z-40 max-lg:shadow-lg',
      sidebar.mobileOpen.value ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full',
    ]"
  >
    <!-- Logo -->
    <div class="flex h-[var(--layout-header-height)] items-center justify-between px-4">
      <AppLogo :compact="sidebar.collapsed.value" />
      <button
        v-if="!sidebar.collapsed.value"
        type="button"
        class="rounded-md p-1.5 text-foreground-muted hover:bg-state-hover hover:text-foreground max-lg:hidden"
        :aria-label="t('sidebar.collapse')"
        @click="sidebar.toggleCollapsed()"
      >
        <IconBase name="panel-left" :size="18" />
      </button>
      <button
        v-if="sidebar.collapsed.value"
        type="button"
        class="rounded-md p-1.5 text-foreground-muted hover:bg-state-hover hover:text-foreground max-lg:hidden"
        :aria-label="t('sidebar.expand')"
        @click="sidebar.toggleCollapsed()"
      >
        <IconBase name="panel-right" :size="18" />
      </button>
    </div>

    <!-- Navigation -->
    <div class="px-3 pt-2">
      <SidebarNav v-if="!sidebar.collapsed.value" />
      <nav v-else class="flex flex-col items-center gap-2" aria-label="Main navigation (compact)">
        <RouterLink
          v-for="item in [
            { to: '/', icon: 'home' as const, label: t('nav.learning') },
            { to: '/documentation', icon: 'book-open' as const, label: t('nav.documentation') },
            { to: '/playground', icon: 'terminal' as const, label: t('nav.playground') },
          ]"
          :key="item.to"
          :to="item.to"
          class="rounded-lg p-2 text-foreground-muted hover:bg-state-hover hover:text-foreground"
          :title="item.label"
          :aria-label="item.label"
        >
          <IconBase :name="item.icon" :size="20" />
        </RouterLink>
      </nav>
    </div>

    <!-- Projects -->
    <div class="mt-5 flex min-h-0 flex-1 flex-col px-2.5">
      <div class="flex items-center justify-between px-1">
        <button
          type="button"
          class="flex items-center gap-1 text-sm font-semibold text-foreground-muted hover:text-foreground"
          :aria-expanded="projectsOpen"
          @click="projectsOpen = !projectsOpen"
        >
          <IconBase
            name="chevron-down"
            :size="14"
            class="transition-transform"
            :class="projectsOpen ? '' : '-rotate-90 rtl:rotate-90'"
          />
          <span v-if="!sidebar.collapsed.value">{{ t('projects.title') }}</span>
        </button>
        <button
          v-if="!sidebar.collapsed.value"
          type="button"
          class="rounded-md p-1 text-foreground-muted hover:bg-state-hover hover:text-foreground"
          :aria-label="t('projects.newTitle')"
          @click="modals.openNewProject()"
        >
          <IconBase name="plus" :size="16" />
        </button>
      </div>

      <div v-if="projectsOpen" class="mt-1.5 flex flex-col gap-0.5 overflow-y-auto scroll-panel">
        <div
          v-for="project in projects.state.projects"
          :key="project.id"
          class="group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors"
          :class="
            projects.state.activeProjectId === project.id
              ? 'bg-accent-soft'
              : 'hover:bg-state-hover'
          "
        >
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-2 text-start"
            :title="sidebar.collapsed.value ? project.name : undefined"
            @click="projects.setActive(project.id)"
          >
            <span
              class="size-2 shrink-0 rounded-full"
              :class="
                projects.state.activeProjectId === project.id ? 'bg-accent' : 'bg-border-strong'
              "
            />
            <span
              v-if="!sidebar.collapsed.value"
              class="truncate text-sm"
              :class="
                projects.state.activeProjectId === project.id
                  ? 'font-semibold text-accent-text'
                  : 'text-foreground-muted'
              "
            >
              {{ project.name }}
            </span>
          </button>
          <template v-if="!sidebar.collapsed.value">
            <BaseBadge v-if="projects.state.activeProjectId === project.id" variant="success" dot>
              {{ t('projects.active') }}
            </BaseBadge>
            <button
              type="button"
              class="rounded-md p-1 text-foreground-subtle opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
              :aria-label="t('projects.detailsTitle', { name: project.name })"
              @click="modals.openDetails(project.id)"
            >
              <IconBase name="chevron-right" :size="14" />
            </button>
          </template>
        </div>

        <button
          v-if="!sidebar.collapsed.value"
          type="button"
          class="mt-2 flex items-center justify-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm font-medium text-foreground-muted transition-colors hover:bg-state-hover hover:text-foreground"
          @click="modals.openNewProject()"
        >
          <IconBase name="plus" :size="16" />
          {{ t('projects.new') }}
        </button>
      </div>
    </div>

    <!-- GitHub + account -->
    <div class="mt-3 flex flex-col gap-2.5 p-2.5">
      <GitHubCard v-if="!sidebar.collapsed.value" @manage="githubNotice = true" />
      <button
        v-else
        type="button"
        class="mx-auto rounded-full p-2 text-foreground-muted hover:bg-state-hover"
        :aria-label="t('github.connected')"
        @click="githubNotice = true"
      >
        <IconBase name="github" :size="20" />
      </button>
      <UserCard v-if="!sidebar.collapsed.value" />
      <button
        v-else
        type="button"
        class="mx-auto flex size-9 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent-text"
        :aria-label="t('user.account')"
        @click="sidebar.toggleCollapsed()"
      >
        SA
      </button>
    </div>
  </aside>

  <!-- GitHub manage notice (integration arrives in Phase 2). -->
  <Teleport to="body">
    <div
      v-if="githubNotice"
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      :aria-label="t('github.manage')"
    >
      <div class="absolute inset-0 bg-overlay" @click="githubNotice = false" />
      <div
        class="relative w-full max-w-md rounded-xl border border-border bg-surface-elevated p-5 shadow-lg"
      >
        <h2 class="mb-3 text-xl font-bold text-foreground">{{ t('github.manage') }}</h2>
        <p class="mb-6 text-base text-foreground-muted">{{ t('github.manageNotice') }}</p>
        <button
          type="button"
          class="rounded-full bg-accent px-5 py-2.5 font-semibold text-on-accent hover:bg-accent-hover"
          @click="githubNotice = false"
        >
          {{ t('common.close') }}
        </button>
      </div>
    </div>
  </Teleport>
</template>
