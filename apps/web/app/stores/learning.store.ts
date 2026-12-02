/**
 * Pinia learning store — recommended paths, lesson/step navigation, onboarding
 * level, and persisted progress (task §2, §5, §9). Progress lives in the API
 * database (independent of terminal session state); this store is the UI
 * mirror. `createLearningStore` injects content/progress seams for tests.
 */
import { computed, reactive, ref } from 'vue';

import {
  recommendedPathId,
  summarizePath,
  type LessonDefinition,
  type LessonStep,
} from '@ezgit/learning-engine';
import type {
  ExerciseValidationResult,
  LearningProgressSummary,
  UserLevel,
} from '@ezgit/shared-types';

import {
  CatalogLearningRepository,
  type LearningRepository,
} from '~/repositories/learning.repository';
import {
  ApiProgressRepository,
  MockProgressRepository,
  type ProgressRepository,
} from '~/repositories/progress.repository';

export interface LearningStoreState {
  currentPathId: string;
  currentLessonId: string | null;
  currentStepId: string | null;
  selectedLevel: UserLevel;
}

export function createLearningStore(
  repository: LearningRepository = new CatalogLearningRepository(),
  progress: ProgressRepository = new ApiProgressRepository(),
) {
  const paths = ref(repository.paths());
  const lessons = ref(repository.lessons());

  /** Persisted progress state (null profile = onboarding needed). */
  const summary = ref<LearningProgressSummary | null>(null);

  const state = reactive<LearningStoreState>({
    currentPathId: recommendedPathId('beginner'),
    currentLessonId: null,
    currentStepId: null,
    selectedLevel: 'beginner',
  });

  function currentLesson(): LessonDefinition {
    const id = state.currentLessonId;
    const found = id === null ? undefined : repository.lessonById(id);
    return found ?? repository.lessons()[0]!;
  }

  const currentStep = computed<LessonStep | null>(() => {
    const lesson = currentLesson();
    return lesson.steps.find((step) => step.id === state.currentStepId) ?? lesson.steps[0] ?? null;
  });

  const pathLessons = computed(() =>
    lessons.value
      .filter((lesson) => lesson.pathId === state.currentPathId)
      .sort((a, b) => a.order - b.order),
  );

  /** 0–100 percent over the current path (from persisted progress). */
  const progressPercent = computed(() => {
    const done = summary.value?.completedLessonIds ?? [];
    return summarizePath(lessons.value, state.currentPathId, done).percentComplete;
  });

  const isOnboarded = computed(() => summary.value !== null && summary.value.profile !== null);

  /** {completed, total} steps of one lesson (step-level persistence). */
  function lessonProgress(lessonId: string): { completed: number; total: number } {
    const lesson = repository.lessonById(lessonId);
    const total = lesson?.steps.length ?? 0;
    const done = summary.value?.completedStepIdsByLesson[lessonId]?.length ?? 0;
    return { completed: Math.min(done, total), total };
  }

  function isStepComplete(lessonId: string, stepId: string): boolean {
    return summary.value?.completedStepIdsByLesson[lessonId]?.includes(stepId) === true;
  }

  function isExerciseComplete(lessonId: string, exerciseId: string): boolean {
    void lessonId;
    return summary.value?.completedExerciseIds.includes(exerciseId) === true;
  }

  function currentStepIndex(): number {
    const lesson = currentLesson();
    const index = lesson.steps.findIndex((step) => step.id === state.currentStepId);
    return index === -1 ? 0 : index;
  }

  /** Loads persisted progress (call on workspace mount). */
  async function loadProgress(): Promise<void> {
    summary.value = await progress.summary();
    const profile = summary.value.profile;
    if (profile !== null) {
      state.selectedLevel = profile.level;
      selectPath(recommendedPathId(profile.level));
      if (profile.currentLessonId !== null && repository.lessonById(profile.currentLessonId)) {
        selectLesson(profile.currentLessonId, false);
      }
    }
  }

  /** Onboarding level selection (task §2) — never restricts access. */
  async function chooseLevel(level: UserLevel): Promise<void> {
    state.selectedLevel = level;
    selectPath(recommendedPathId(level));
    await progress.setLevel(level);
    summary.value = await progress.summary();
  }

  function selectPath(pathId: string): void {
    if (!paths.value.some((path) => path.id === pathId)) return;
    state.currentPathId = pathId;
  }

  function selectLesson(lessonId: string, persist = true): void {
    const lesson = repository.lessonById(lessonId);
    if (lesson === undefined) return;
    state.currentLessonId = lesson.id;
    state.currentStepId = lesson.steps[0]?.id ?? null;
    if (persist) void progress.selectLesson(lesson.id).catch(() => undefined);
  }

  function selectStep(stepId: string): void {
    state.currentStepId = stepId;
  }

  /** Marks the active step complete and persists it (idempotent). */
  async function markCurrentStepComplete(projectId?: string): Promise<void> {
    const lesson = currentLesson();
    const step = currentStep.value;
    if (step === null) return;
    if (projectId !== undefined) {
      await progress.completeStep(lesson.id, step.id, projectId);
      summary.value = await progress.summary();
    }
    const steps = lesson.steps;
    const index = steps.findIndex((candidate) => candidate.id === step.id);
    const next = steps[index + 1];
    if (next !== undefined) state.currentStepId = next.id;
  }

  /** Runs server-side, repository-state exercise validation (task §7). */
  async function validateExercise(
    lessonId: string,
    exerciseId: string,
    projectId: string,
  ): Promise<ExerciseValidationResult> {
    const result = await progress.validateExercise(lessonId, exerciseId, projectId);
    summary.value = await progress.summary();
    return result;
  }

  return {
    state,
    paths,
    lessons,
    summary,
    currentLesson,
    currentStep,
    pathLessons,
    progressPercent,
    isOnboarded,
    lessonProgress,
    isStepComplete,
    isExerciseComplete,
    currentStepIndex,
    loadProgress,
    chooseLevel,
    selectPath,
    selectLesson,
    selectStep,
    markCurrentStepComplete,
    validateExercise,
  };
}

export type LearningStore = ReturnType<typeof createLearningStore>;

let singleton: LearningStore | null = null;

/** App-wide singleton (plain module store, matching the other stores). */
export function useLearningStore(): LearningStore {
  singleton ??= createLearningStore(new CatalogLearningRepository(), new ApiProgressRepository());
  return singleton;
}

/** Test seam: install a store with injected dependencies. */
export function resetLearningStoreForTests(
  repository: LearningRepository = new CatalogLearningRepository(),
  progress: ProgressRepository = new MockProgressRepository(),
): LearningStore {
  singleton = createLearningStore(repository, progress);
  return singleton;
}
