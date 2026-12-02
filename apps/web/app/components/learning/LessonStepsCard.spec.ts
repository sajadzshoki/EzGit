/**
 * LessonStepsCard tests — content rendering and step selection against the
 * development fixtures (task §3, §5).
 */
import { beforeEach, describe, expect, it } from 'vitest';

import LessonStepsCard from './LessonStepsCard.vue';
import { mountWithPlugins } from '~/test-utils';
import { MockLearningRepository } from '~/repositories/learning.repository';
import { MockProgressRepository } from '~/repositories/progress.repository';
import { resetLearningStoreForTests, useLearningStore } from '~/stores/learning.store';

describe('LessonStepsCard', () => {
  const lesson = new MockLearningRepository().lessonById('first-commit')!;

  beforeEach(() => {
    resetLearningStoreForTests(new MockLearningRepository(), new MockProgressRepository());
  });

  it('renders the lesson content', async () => {
    const wrapper = await mountWithPlugins(LessonStepsCard, { props: { lesson } });
    const text = wrapper.text();
    expect(text).toContain('Your First Commit');
    expect(text).toContain('Beginner');
    expect(text).toContain('0 / 4');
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

  it('reflects persisted step completion (no seeded state)', async () => {
    const wrapper = await mountWithPlugins(LessonStepsCard, { props: { lesson } });
    expect(wrapper.text()).toContain('Your First Commit');
    const learning = useLearningStore();
    await learning.markCurrentStepComplete('proj-1');
    await learning.loadProgress();
    expect(learning.isStepComplete('first-commit', 'step-1')).toBe(true);
    expect(learning.isStepComplete('first-commit', 'step-2')).toBe(false);
  });
});
