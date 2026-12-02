/**
 * Docs store — documentation panel state: search, category expansion,
 * command selection. Filtering logic is pure and unit-tested.
 */

import { computed, reactive, readonly } from 'vue';

import type { ComputedRef } from 'vue';
import type { CommandCategory, CommandDefinition } from '@ezgit/learning-engine';

import type { CommandCategoryGroup, CommandRepository } from '~/repositories/commands.repository';
import { CatalogCommandRepository } from '~/repositories/commands.repository';
import { normalizeQuery } from '~/utils/localized';

export interface DocsState {
  query: string;
  expandedCategories: CommandCategory[];
  selectedCommandId: string | null;
}

export interface DocsStore {
  state: ReturnType<typeof readonly<DocsState>>;
  /** Groups shown right now: search results or full catalog. */
  visibleGroups: ComputedRef<CommandCategoryGroup[]>;
  isSearching: () => boolean;
  matchCount: () => number;
  selectedCommand: ComputedRef<CommandDefinition | null>;
  setQuery(query: string): void;
  toggleCategory(category: CommandCategory): void;
  isExpanded(category: CommandCategory): boolean;
  selectCommand(id: string | null): void;
  commandsForLessons(ids: string[]): CommandDefinition[];
}

export function filterCommandGroups(
  groups: CommandCategoryGroup[],
  query: string,
): CommandCategoryGroup[] {
  const q = normalizeQuery(query);
  if (q === '') return groups;
  return groups
    .map((group) => ({
      category: group.category,
      commands: group.commands.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.summary.en.toLowerCase().includes(q) ||
          (c.summary.fa ?? '').includes(q),
      ),
    }))
    .filter((group) => group.commands.length > 0);
}

export function createDocsStore(
  repository: CommandRepository = new CatalogCommandRepository(),
): DocsStore {
  const allGroups = repository.categories();

  const state = reactive<DocsState>({
    query: '',
    // First two categories open by default (matches the reference feel).
    expandedCategories: ['getting-started', 'basic'],
    selectedCommandId: null,
  });

  const visibleGroups = computed(() => filterCommandGroups(allGroups, state.query));

  const selectedCommand = computed(() => {
    if (state.selectedCommandId === null) return null;
    return (
      allGroups.flatMap((g) => g.commands).find((c) => c.id === state.selectedCommandId) ?? null
    );
  });

  return {
    state: readonly(state),
    visibleGroups,
    selectedCommand,
    isSearching: () => normalizeQuery(state.query) !== '',
    matchCount: () => visibleGroups.value.reduce((sum, g) => sum + g.commands.length, 0),
    setQuery(query) {
      state.query = query;
    },
    toggleCategory(category) {
      state.expandedCategories = state.expandedCategories.includes(category)
        ? state.expandedCategories.filter((c) => c !== category)
        : [...state.expandedCategories, category];
    },
    isExpanded(category) {
      return state.expandedCategories.includes(category);
    },
    selectCommand(id) {
      state.selectedCommandId = id;
    },
    commandsForLessons: (ids) => repository.byIds(ids),
  };
}

let singleton: DocsStore | null = null;

export function useDocsStore(): DocsStore {
  singleton ??= createDocsStore();
  return singleton;
}
