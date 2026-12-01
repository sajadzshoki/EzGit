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
import { useAuthStore } from '~/stores/auth.store';
import { useProjectsStore } from '~/stores/projects.store';

import GitHubCard from './GitHubCard.vue';
import SidebarNav from './SidebarNav.vue';
import UserCard from './UserCard.vue';

const { t } = useAppLocale();
const sidebar = useSidebar();
const modals = useProjectModals();
const projects = useProjectsStore();
const auth = useAuthStore();
const projectsOpen = ref(true);
const disconnecting = ref(false);

async function disconnectGitHub() {
  disconnecting.value = true;
  await auth.disconnect();
  disconnecting.value = false;
  githubNotice.value = false;
}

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
        <!-- Loading / empty states (Phase 2 requirement §7). -->
        <div
          v-if="projects.state.loading && projects.state.projects.length === 0"
          class="px-2 py-2"
          role="status"
        >
          <div
            v-for="n in 2"
            :key="n"
            class="mb-1.5 h-7 animate-pulse rounded-md bg-surface-sunken"
          />
          <p v-if="!sidebar.collapsed.value" class="mt-1 text-xs text-foreground-muted">
            {{ t('projects.loading') }}
          </p>
        </div>
        <div
          v-else-if="!projects.state.loading && projects.state.projects.length === 0"
          class="px-2 py-2"
        >
          <p v-if="!sidebar.collapsed.value" class="text-xs leading-relaxed text-foreground-muted">
            {{ t('projects.empty') }}
          </p>
          <button
            v-if="!sidebar.collapsed.value"
            type="button"
            class="mt-2 w-full rounded-md border border-border px-2 py-1.5 text-xs font-semibold text-accent-text hover:bg-state-hover"
            @click="modals.openNewProject()"
          >
            {{ t('projects.emptyCta') }}
          </button>
        </div>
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

  <!-- GitHub connection management (Phase 2). -->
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
        <template v-if="auth.state.github !== null">
          <p class="mb-2 text-base text-foreground-muted">{{ t('github.manageNotice') }}</p>
          <div class="mb-4 rounded-lg border border-border bg-surface-sunken px-3 py-2.5">
            <p class="text-sm font-semibold text-foreground">@{{ auth.state.github.login }}</p>
            <p v-if="auth.state.github.needsReconnect" class="mt-1 text-xs text-state-warning">
              {{ t('github.reconnectNotice') }}
            </p>
          </div>
          <div class="mb-4 flex flex-wrap items-center gap-3">
            <a
              :href="auth.state.github.githubSettingsUrl"
              target="_blank"
              rel="noreferrer"
              class="text-sm font-semibold text-accent-text hover:underline"
            >
              {{ t('github.openSettings') }}
            </a>
            <button
              type="button"
              class="text-sm font-semibold text-state-danger hover:underline"
              :disabled="disconnecting"
              @click="disconnectGitHub"
            >
              {{ t('github.disconnect') }}
            </button>
          </div>
        </template>
        <p v-else class="mb-6 text-base text-foreground-muted">
          {{ t('github.disconnectedNotice') }}
        </p>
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
