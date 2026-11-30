import { describe, expect, it } from 'vitest';

import { MockLearningRepository } from '~/repositories/learning.repository';
import { createLearningStore } from './learning.store';

describe('learning store', () => {
  it('starts on the first lesson with step 1 complete (reference state)', () => {
    const store = createLearningStore(new MockLearningRepository());
    expect(store.currentLesson().id).toBe('first-commit');
    expect(store.lessonProgress('first-commit')).toEqual({ completed: 1, total: 4 });
    expect(store.isStepComplete('first-commit', 'step-1')).toBe(true);
  });

  it('marks steps complete and advances progress once', () => {
    const store = createLearningStore(new MockLearningRepository());
    store.selectStep('step-2');
    store.markCurrentStepComplete();
    store.markCurrentStepComplete();
    expect(store.lessonProgress('first-commit')).toEqual({ completed: 2, total: 4 });
  });

  it('selects lessons and resets the active step', () => {
    const store = createLearningStore(new MockLearningRepository());
    store.selectLesson('branches-intro');
    expect(store.currentLesson().id).toBe('branches-intro');
    expect(store.state.currentStepId).toBe('step-1');
    store.selectLesson('missing-lesson');
    expect(store.currentLesson().id).toBe('branches-intro');
  });

  it('tracks the current step index for the workspace UI', () => {
    const store = createLearningStore(new MockLearningRepository());
    expect(store.currentStepIndex()).toBe(0);
    store.selectStep('step-3');
    expect(store.currentStepIndex()).toBe(2);
  });
});
