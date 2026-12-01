<script setup lang="ts">
/**
 * CommitTimelineViz — commit-graph visualization (docs/LEARNING-SYSTEM.md §7).
 * Renders actual mock repository state from the terminal session: commits are
 * never invented here.
 */
import type { MockCommit } from '~/utils/mock-git-engine';

defineProps<{ commits: MockCommit[]; label: string }>();
</script>

<template>
  <figure class="rounded-md bg-surface-sunken px-5 py-5">
    <div class="mx-auto flex max-w-xl items-end justify-between gap-2">
      <div
        v-for="(commit, index) in commits"
        :key="commit.hash"
        class="relative z-10 flex flex-1 flex-col items-center"
      >
        <!-- HEAD marker over the current commit -->
        <div class="mb-1 flex h-12 flex-col items-center justify-end">
          <template v-if="index === commits.length - 1">
            <span
              class="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-on-accent shadow-xs"
            >
              HEAD
            </span>
            <svg width="12" height="12" viewBox="0 0 12 12" class="text-accent" aria-hidden="true">
              <path
                d="M6 0v9M2.5 6l3.5 3.5L9.5 6"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </template>
        </div>

        <!-- Connector -->
        <span
          v-if="index > 0"
          class="absolute top-[4.25rem] end-1/2 h-0.5 w-full bg-border-strong"
          aria-hidden="true"
        />

        <span
          class="size-6 rounded-full border-2"
          :class="
            index === commits.length - 1
              ? 'border-accent bg-accent'
              : 'border-border-strong bg-surface'
          "
        />
        <span class="mt-3 max-w-24 text-center text-xs leading-tight text-foreground-muted">
          {{ commit.message }}
        </span>
        <code dir="ltr" class="mt-1 text-[10px] text-foreground-subtle">{{ commit.hash }}</code>
      </div>
    </div>
    <figcaption class="mt-4 text-center text-xs text-foreground-subtle">{{ label }}</figcaption>
  </figure>
</template>
