/**
 * Progress repository — REST seam for learning progress, onboarding level,
 * exercise validation, and repository snapshots (task §7–§9).
 *
 * `ApiProgressRepository` talks to `POST /api/v1/learning/...`;
 * `MockProgressRepository` keeps stores and specs fully offline.
 */
import type {
  ExerciseValidationResult,
  LearningProfile,
  LearningProgressSummary,
  LessonProgress,
  UserLevel,
} from '@ezgit/shared-types';
import type { RepoStateSnapshot } from '@ezgit/learning-engine';

import { ApiClient } from '~/composables/useApi';

export interface ProgressRepository {
  summary(): Promise<LearningProgressSummary>;
  setLevel(level: UserLevel): Promise<LearningProfile>;
  selectLesson(lessonId: string): Promise<LearningProfile>;
  completeStep(lessonId: string, stepId: string, projectId: string): Promise<LessonProgress>;
  validateExercise(
    lessonId: string,
    exerciseId: string,
    projectId: string,
  ): Promise<ExerciseValidationResult>;
  repoState(projectId: string): Promise<RepoStateSnapshot>;
}

export class ApiProgressRepository implements ProgressRepository {
  readonly #api: ApiClient;
  constructor(api: ApiClient = new ApiClient()) {
    this.#api = api;
  }

  summary(): Promise<LearningProgressSummary> {
    return this.#api.get<LearningProgressSummary>('/learning/profile');
  }

  setLevel(level: UserLevel): Promise<LearningProfile> {
    return this.#api.post<LearningProfile>('/learning/profile', { level });
  }

  selectLesson(lessonId: string): Promise<LearningProfile> {
    return this.#api.post<LearningProfile>(
      `/learning/lessons/${encodeURIComponent(lessonId)}/select`,
    );
  }

  completeStep(lessonId: string, stepId: string, projectId: string): Promise<LessonProgress> {
    return this.#api.post<LessonProgress>(
      `/learning/lessons/${encodeURIComponent(lessonId)}/steps/${encodeURIComponent(stepId)}`,
      { projectId },
    );
  }

  validateExercise(
    lessonId: string,
    exerciseId: string,
    projectId: string,
  ): Promise<ExerciseValidationResult> {
    return this.#api.post<ExerciseValidationResult>(
      `/learning/lessons/${encodeURIComponent(lessonId)}/exercises/${encodeURIComponent(exerciseId)}/validate`,
      { projectId },
    );
  }

  repoState(projectId: string): Promise<RepoStateSnapshot> {
    return this.#api.get<RepoStateSnapshot>(
      `/learning/projects/${encodeURIComponent(projectId)}/state`,
    );
  }
}

/** In-memory progress seam for specs (no network, no real database). */
export class MockProgressRepository implements ProgressRepository {
  level: UserLevel | null = null;
  currentLessonId: string | null = null;
  readonly steps = new Map<string, Set<string>>();
  readonly exercises = new Map<string, Set<string>>();
  /** Tests script what validation should return. */
  validationResult: ExerciseValidationResult | null = null;
  snapshot: RepoStateSnapshot = {
    commits: [],
    branches: [],
    headBranch: null,
    headCommit: '',
    status: [],
    stashCount: 0,
    remotes: [],
    tags: [],
    files: [],
    untrackedFiles: [],
    conflictFiles: [],
    hasMergeConflict: false,
  };

  async summary(): Promise<LearningProgressSummary> {
    const completedExerciseIds = [...this.exercises.values()].flatMap((set) => [...set]);
    const completedStepIdsByLesson: Record<string, string[]> = {};
    for (const [key, set] of this.steps) {
      completedStepIdsByLesson[key.slice(key.indexOf(':') + 1)] = [...set];
    }
    return {
      profile:
        this.level === null
          ? null
          : {
              userId: 'u1',
              level: this.level,
              currentLessonId: this.currentLessonId,
              updatedAt: new Date().toISOString(),
            },
      completedLessonIds: [],
      completedStepIdsByLesson,
      completedExerciseIds,
      percentComplete: 0,
      lastActivityAt: this.currentLessonId === null ? null : new Date().toISOString(),
    };
  }

  async setLevel(level: UserLevel): Promise<LearningProfile> {
    this.level = level;
    return {
      userId: 'u1',
      level,
      currentLessonId: this.currentLessonId,
      updatedAt: new Date().toISOString(),
    };
  }

  async selectLesson(lessonId: string): Promise<LearningProfile> {
    this.currentLessonId = lessonId;
    return this.summary().then((s) => s.profile!);
  }

  async completeStep(lessonId: string, stepId: string, projectId: string): Promise<LessonProgress> {
    const key = `${projectId}:${lessonId}`;
    const set = this.steps.get(key) ?? new Set<string>();
    set.add(stepId);
    this.steps.set(key, set);
    return {
      id: 'p1',
      userId: 'u1',
      projectId,
      lessonId,
      status: 'in-progress',
      completedStepIds: [...set],
      completedExerciseIds: [...(this.exercises.get(key) ?? new Set())],
      updatedAt: new Date().toISOString(),
    };
  }

  async validateExercise(
    lessonId: string,
    exerciseId: string,
    projectId: string,
  ): Promise<ExerciseValidationResult> {
    const result = this.validationResult ?? {
      lessonId,
      exerciseId,
      passed: true,
      checks: [{ type: 'commit-exists', passed: true, detail: 'ok' }],
    };
    if (result.passed) {
      const key = `${projectId}:${lessonId}`;
      const set = this.exercises.get(key) ?? new Set<string>();
      set.add(exerciseId);
      this.exercises.set(key, set);
    }
    return result;
  }

  async repoState(_projectId: string): Promise<RepoStateSnapshot> {
    return this.snapshot;
  }
}
