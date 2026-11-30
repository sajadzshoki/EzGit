import { describe, expect, it } from 'vitest';

import { MockCommandRepository } from '~/repositories/commands.repository';
import { createDocsStore, filterCommandGroups } from './docs.store';

describe('filterCommandGroups', () => {
  const groups = new MockCommandRepository().categories();

  it('returns all groups when the query is empty', () => {
    expect(filterCommandGroups(groups, '')).toBe(groups);
    expect(filterCommandGroups(groups, '   ')).toBe(groups);
  });

  it('filters commands by name and summary across categories', () => {
    const filtered = filterCommandGroups(groups, 'commit');
    const names = filtered.flatMap((g) => g.commands.map((c) => c.name));
    expect(names).toContain('git commit');
    expect(names).toContain('git cherry-pick');
    expect(filtered.every((g) => g.commands.length > 0)).toBe(true);
  });

  it('drops categories without matches', () => {
    const filtered = filterCommandGroups(groups, 'zzz-nothing');
    expect(filtered).toHaveLength(0);
  });

  it('matches Persian summaries', () => {
    const filtered = filterCommandGroups(groups, 'کامیت');
    expect(filtered.flatMap((g) => g.commands).length).toBeGreaterThan(0);
  });
});

describe('docs store', () => {
  it('exposes category counts matching the reference (2/4/3/4/2/4/3/3)', () => {
    const store = createDocsStore(new MockCommandRepository());
    expect(store.visibleGroups.value.map((g) => g.commands.length)).toEqual([
      2, 4, 3, 4, 2, 4, 3, 3,
    ]);
  });

  it('toggles categories and selects commands', () => {
    const store = createDocsStore(new MockCommandRepository());
    expect(store.isExpanded('getting-started')).toBe(true);
    store.toggleCategory('getting-started');
    expect(store.isExpanded('getting-started')).toBe(false);
    store.toggleCategory('getting-started');
    expect(store.isExpanded('getting-started')).toBe(true);

    store.selectCommand('git-commit');
    expect(store.selectedCommand.value?.name).toBe('git commit');
    store.selectCommand(null);
    expect(store.selectedCommand.value).toBeNull();
  });

  it('reports search state and match counts', () => {
    const store = createDocsStore(new MockCommandRepository());
    expect(store.isSearching()).toBe(false);
    store.setQuery('branch');
    expect(store.isSearching()).toBe(true);
    expect(store.matchCount()).toBeGreaterThan(0);
    expect(store.matchCount()).toBe(
      store.visibleGroups.value.reduce((s, g) => s + g.commands.length, 0),
    );
  });

  it('resolves commands for lessons', () => {
    const store = createDocsStore(new MockCommandRepository());
    const commands = store.commandsForLessons(['git-status', 'git-add']);
    expect(commands.map((c) => c.id)).toEqual(['git-status', 'git-add']);
  });
});
