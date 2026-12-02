import { beforeEach, describe, expect, it } from 'vitest';

import DocsPanel from './DocsPanel.vue';
import { mountWithPlugins } from '~/test-utils';
import { useDocsStore } from '~/stores/docs.store';

describe('DocsPanel', () => {
  // The docs store is session state shared across mounts (by design); reset the
  // bits each test cares about.
  beforeEach(() => {
    const docs = useDocsStore();
    docs.setQuery('');
    docs.selectCommand(null);
  });
  it('renders all eight command categories with counts', async () => {
    const wrapper = await mountWithPlugins(DocsPanel);
    const text = wrapper.text();
    expect(text).toContain('Getting Started');
    expect(text).toContain('Basic Commands');
    expect(text).toContain('History');
    expect(text).toContain('Branching');
    expect(text).toContain('Merging');
    expect(text).toContain('Remote');
    expect(text).toContain('Undoing Changes');
    expect(text).toContain('Advanced');
    expect(text).toContain('2 commands');
    expect(text).toContain('4 commands');
  });

  it('filters the catalog while searching', async () => {
    const wrapper = await mountWithPlugins(DocsPanel);
    const input = wrapper.find('input');
    await input.setValue('cherry');
    expect(wrapper.text()).toContain('1 matching commands');
    // Non-matching categories disappear while searching:
    expect(wrapper.text()).not.toContain('Getting Started');
    expect(wrapper.text()).toContain('git cherry-pick');
  });

  it('expands categories and selects a command to show details', async () => {
    const wrapper = await mountWithPlugins(DocsPanel);
    const docs = useDocsStore();

    // "Basic Commands" is expanded by default → git commit row is visible:
    const commandRow = wrapper.findAll('button').find((b) => b.text().includes('git commit'));
    expect(commandRow).toBeDefined();
    await commandRow!.trigger('click');
    expect(docs.state.selectedCommandId).toBe('git-commit');
    expect(wrapper.text()).toContain('What it does');
    expect(wrapper.text()).toContain('Record staged changes');

    // Toggling a collapsed category expands it:
    const history = wrapper.findAll('button').find((b) => b.text().includes('History'));
    await history!.trigger('click');
    expect(docs.isExpanded('history')).toBe(true);
  });

  it('switches between Git Commands, Course, and Progress tabs', async () => {
    const wrapper = await mountWithPlugins(DocsPanel);
    const course = wrapper.findAll('button').find((b) => b.text() === 'Course');
    await course!.trigger('click');
    expect(wrapper.text()).toContain('Git from zero');
    expect(wrapper.text()).toContain('git commit');

    const progress = wrapper.findAll('button').find((b) => b.text() === 'Progress');
    await progress!.trigger('click');
    expect(wrapper.text()).toContain('Branches & collaboration');
    expect(wrapper.text()).toContain('saved to your account');
  });
});
