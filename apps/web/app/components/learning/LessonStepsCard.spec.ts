import { describe, expect, it } from 'vitest';

import LessonStepsCard from './LessonStepsCard.vue';
import { mountWithPlugins } from '~/test-utils';
import { MockLearningRepository } from '~/repositories/learning.repository';
import { useLearningStore } from '~/stores/learning.store';

describe('LessonStepsCard', () => {
  const lesson = new MockLearningRepository().lessonById('first-commit')!;

  it('renders the reference lesson content', async () => {
    const wrapper = await mountWithPlugins(LessonStepsCard, { props: { lesson } });
    const text = wrapper.text();
    expect(text).toContain('Your First Commit');
    expect(text).toContain('Beginner');
    expect(text).toContain('1 / 4');
    expect(text).toContain('Check the status');
    expect(text).toContain('git status');
    expect(text).toContain('git commit -m "Initial commit"');
    expect(text).toContain('reset your project');
  });

  it('selects a step when clicked', async () => {
    const wrapper = await mountWithPlugins(LessonStepsCard, { props: { lesson } });
    const learning = useLearningStore();
    const step = wrapper.findAll('button').find((b) => b.text().includes('Add your file'));
    await step!.trigger('click');
    expect(learning.state.currentStepId).toBe('step-2');
  });

  it('marks step 1 as complete (seeded progress)', async () => {
    const wrapper = await mountWithPlugins(LessonStepsCard, { props: { lesson } });
    // First step has a completed state (check icon inside number circle):
    expect(wrapper.findAll('svg').length).toBeGreaterThan(0);
    const learning = useLearningStore();
    expect(learning.isStepComplete('first-commit', 'step-1')).toBe(true);
    expect(learning.isStepComplete('first-commit', 'step-2')).toBe(false);
  });
});
