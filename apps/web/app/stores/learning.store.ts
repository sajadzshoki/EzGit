/**
 * Learning store — current lesson/step selection and progress tracking.
 * Progress semantics mirror docs/LEARNING-SYSTEM.md §6 (per user/lesson/step).
 */

import { reactive, readonly } from 'vue';

import type { LessonDefinition } from '@ezgit/learning-engine';

import type { LearningRepository } from '~/repositories/learning.repository';
import { MockLearningRepository } from '~/repositories/learning.repository';

export interface LearningState {
  currentLessonId: string;
  currentStepId: string;
  /** lessonId → completed step ids. */
  completed: Record<string, string[]>;
}

export interface LearningStore {
  state: ReturnType<typeof readonly<LearningState>>;
  currentLesson(): LessonDefinition;
  currentStepIndex(): number;
  completedCount(lessonId: string): number;
  lessonProgress(lessonId: string): { completed: number; total: number };
  selectLesson(lessonId: string): void;
  selectStep(stepId: string): void;
  markCurrentStepComplete(): void;
  isStepComplete(lessonId: string, stepId: string): boolean;
}

export function createLearningStore(
  repository: LearningRepository = new MockLearningRepository(),
): LearningStore {
  const lessonList = repository.lessons();
  const firstLesson = lessonList[0];
  if (firstLesson === undefined) throw new Error('learning store requires at least one lesson');
  /** Guaranteed non-undefined (validated above) — keeps closure return types total. */
  const fallbackLesson: LessonDefinition = firstLesson;

  const state = reactive<LearningState>({
    currentLessonId: firstLesson.id,
    currentStepId: firstLesson.steps[0]?.id ?? '',
    // The reference workspace shows step 1 already done ("1 / 4").
    completed: { [firstLesson.id]: [firstLesson.steps[0]?.id ?? ''] },
  });

  function currentLesson(): LessonDefinition {
    return repository.lessonById(state.currentLessonId) ?? fallbackLesson;
  }

  function completedCount(lessonId: string): number {
    return state.completed[lessonId]?.length ?? 0;
  }

  return {
    state: readonly(state),
    currentLesson,
    completedCount,
    lessonProgress(lessonId) {
      const lesson = repository.lessonById(lessonId) ?? fallbackLesson;
      return { completed: completedCount(lessonId), total: lesson.steps.length };
    },
    currentStepIndex() {
      const lesson = currentLesson();
      return lesson.steps.findIndex((s) => s.id === state.currentStepId);
    },
    selectLesson(lessonId) {
      const lesson = repository.lessonById(lessonId);
      if (lesson === undefined) return;
      state.currentLessonId = lessonId;
      state.currentStepId = lesson.steps[0]?.id ?? '';
    },
    selectStep(stepId) {
      state.currentStepId = stepId;
    },
    markCurrentStepComplete() {
      const lessonId = state.currentLessonId;
      const done = state.completed[lessonId] ?? [];
      if (!done.includes(state.currentStepId)) {
        state.completed = {
          ...state.completed,
          [lessonId]: [...done, state.currentStepId],
        };
      }
    },
    isStepComplete(lessonId, stepId) {
      return (state.completed[lessonId] ?? []).includes(stepId);
    },
  };
}

let singleton: LearningStore | null = null;

export function useLearningStore(): LearningStore {
  singleton ??= createLearningStore();
  return singleton;
}
