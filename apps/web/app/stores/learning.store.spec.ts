/**
 * Learning store tests — navigation, step persistence through the progress
 * seam, onboarding level, and exercise validation (task §2, §5, §9).
 */
import { beforeEach, describe, expect, it } from 'vitest';

import { MockLearningRepository } from '~/repositories/learning.repository';
import { MockProgressRepository } from '~/repositories/progress.repository';
import { createLearningStore, resetLearningStoreForTests } from './learning.store';

describe('learning store', () => {
  let progress: MockProgressRepository;

  beforeEach(() => {
    progress = new MockProgressRepository();
    resetLearningStoreForTests(new MockLearningRepository(), progress);
  });

  it('starts on the first lesson with no steps complete', () => {
    const store = createLearningStore(new MockLearningRepository(), progress);
    expect(store.currentLesson().id).toBe('first-commit');
    expect(store.lessonProgress('first-commit')).toEqual({ completed: 0, total: 4 });
    expect(store.isStepComplete('first-commit', 'step-1')).toBe(false);
  });

  it('persists step completion through the progress repository (idempotent)', async () => {
    const store = createLearningStore(new MockLearningRepository(), progress);
    await store.markCurrentStepComplete('proj-1');
    await progress.completeStep('first-commit', 'step-1', 'proj-1'); // idempotent repeat
    await store.loadProgress();
    expect(store.lessonProgress('first-commit')).toEqual({ completed: 1, total: 4 });
    expect(store.isStepComplete('first-commit', 'step-1')).toBe(true);
    expect(store.isStepComplete('first-commit', 'step-2')).toBe(false);
  });

  it('selects lessons and resets the active step', () => {
    const store = createLearningStore(new MockLearningRepository(), progress);
    store.selectLesson('branches-intro');
    expect(store.currentLesson().id).toBe('branches-intro');
    expect(store.state.currentStepId).toBe('step-1');
    store.selectLesson('missing-lesson');
    expect(store.currentLesson().id).toBe('branches-intro');
  });

  it('tracks the current step index for the workspace UI', () => {
    const store = createLearningStore(new MockLearningRepository(), progress);
    expect(store.currentStepIndex()).toBe(0);
    store.selectStep('step-3');
    expect(store.currentStepIndex()).toBe(2);
  });

  it('records the onboarding level and recommends its path', async () => {
    const store = createLearningStore(new MockLearningRepository(), progress);
    expect(store.isOnboarded.value).toBe(false);
    await store.chooseLevel('beginner');
    expect(store.isOnboarded.value).toBe(true);
    expect(store.state.selectedLevel).toBe('beginner');
    await store.chooseLevel('advanced');
    expect(store.state.selectedLevel).toBe('advanced');
  });

  it('loads persisted progress and resumes the current lesson', async () => {
    await progress.setLevel('intermediate');
    await progress.selectLesson('branches-intro');
    const store = createLearningStore(new MockLearningRepository(), progress);
    await store.loadProgress();
    expect(store.state.selectedLevel).toBe('intermediate');
    expect(store.currentLesson().id).toBe('branches-intro');
  });

  it('validates exercises through the progress seam (task §7)', async () => {
    const store = createLearningStore(new MockLearningRepository(), progress);
    const result = await store.validateExercise('first-commit', 'ex1', 'proj-1');
    expect(result.passed).toBe(true);
    expect(store.isExerciseComplete('first-commit', 'ex1')).toBe(true);
  });

  it('marks step done locally and advances to the next step', async () => {
    const store = createLearningStore(new MockLearningRepository(), progress);
    await store.markCurrentStepComplete('proj-1');
    expect(store.state.currentStepId).toBe('step-2');
    await store.markCurrentStepComplete('proj-1');
    expect(store.state.currentStepId).toBe('step-3');
  });
});
