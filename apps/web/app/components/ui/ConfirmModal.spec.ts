import { describe, expect, it } from 'vitest';

import ConfirmModal from './ConfirmModal.vue';
import { mountWithPlugins } from '~/test-utils';

describe('ConfirmModal', () => {
  it('renders the destructive explanation and emits confirm/cancel', async () => {
    const wrapper = await mountWithPlugins(ConfirmModal, {
      props: {
        open: true,
        title: 'Delete tutorial-2?',
        body: 'Deleting a project removes it permanently.',
        confirmLabel: 'Delete Project',
        danger: true,
      },
    });

    expect(wrapper.text()).toContain('Delete tutorial-2?');
    expect(wrapper.text()).toContain('removes it permanently');

    const buttons = wrapper.findAll('button');
    const confirm = buttons.find((b) => b.text() === 'Delete Project');
    const cancel = buttons.find((b) => b.text() === 'Cancel');
    expect(confirm).toBeDefined();
    expect(cancel).toBeDefined();

    await confirm!.trigger('click');
    expect(wrapper.emitted('confirm')).toHaveLength(1);

    await cancel!.trigger('click');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  it('renders nothing when closed', async () => {
    const wrapper = await mountWithPlugins(ConfirmModal, {
      props: {
        open: false,
        title: 'x',
        body: 'y',
        confirmLabel: 'ok',
      },
    });
    expect(wrapper.text()).not.toContain('x');
  });
});
