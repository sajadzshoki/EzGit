import { beforeEach, describe, expect, it } from 'vitest';

import AppSidebar from './AppSidebar.vue';
import { mountWithPlugins } from '~/test-utils';
import { useProjectModals } from '~/composables/useProjectModals';
import { MockAuthRepository } from '~/repositories/auth.repository';
import { MockProjectRepository } from '~/repositories/project.repository';
import { createAuthStore, setAuthStoreForTests } from '~/stores/auth.store';
import { createProjectsStore, setProjectsStoreForTests } from '~/stores/projects.store';
import { useProjectsStore } from '~/stores/projects.store';

describe('AppSidebar', () => {
  beforeEach(async () => {
    // Component tests run against the mock repositories (no network).
    const projects = createProjectsStore(new MockProjectRepository());
    await projects.load();
    setProjectsStoreForTests(projects);
    const auth = createAuthStore(new MockAuthRepository());
    await auth.load();
    setAuthStoreForTests(auth);
  });

  it('renders navigation, projects, GitHub status, and account', async () => {
    const wrapper = await mountWithPlugins(AppSidebar);
    const text = wrapper.text();
    expect(text).toContain('EZ');
    expect(text).toContain('Learning');
    expect(text).toContain('Documentation');
    expect(text).toContain('Playground');
    expect(text).toContain('Projects');
    expect(text).toContain('tutorial-1');
    expect(text).toContain('tutorial-2');
    expect(text).toContain('New Project');
    expect(text).toContain('Connected with GitHub');
    expect(text).toContain('Sajad');
  });

  it('shows the Active badge on the active project only', async () => {
    const wrapper = await mountWithPlugins(AppSidebar);
    const activeBadges = wrapper.findAll('span').filter((el) => el.text() === 'Active');
    expect(activeBadges).toHaveLength(1);
  });

  it('switches the active project when a project row is clicked', async () => {
    const wrapper = await mountWithPlugins(AppSidebar);
    const projects = useProjectsStore();
    const row = wrapper.findAll('button').find((b) => b.text().includes('tutorial-2'));
    expect(row).toBeDefined();
    await row!.trigger('click');
    expect(projects.activeProject()?.name).toBe('tutorial-2');
  });

  it('opens the New Project modal from the sidebar action', async () => {
    const wrapper = await mountWithPlugins(AppSidebar);
    const modals = useProjectModals();
    const button = wrapper.findAll('button').find((b) => b.text().includes('New Project'));
    await button!.trigger('click');
    expect(modals.state.newProjectOpen).toBe(true);
    modals.closeNewProject();
  });

  it('collapses to the icon rail', async () => {
    const wrapper = await mountWithPlugins(AppSidebar);
    const collapse = wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'Collapse sidebar');
    expect(collapse).toBeDefined();
    await collapse!.trigger('click');
    expect(wrapper.text()).not.toContain('Documentation');
    expect(wrapper.find('[aria-label="Documentation"]').exists()).toBe(true);
  });
});
