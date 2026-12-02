/**
 * LearningService — progress persistence + repository-state exercise
 * validation (docs/LEARNING-SYSTEM.md §6, task §7).
 *
 * Validation inspects REAL repository state through the execution engine
 * (fixed inspection commands, parsed by `@ezgit/learning-engine`) — an
 * exercise passes because the repository LOOKS right, never because a
 * command was typed. Progress is persisted per (user, lesson, project) and is
 * fully independent of terminal session state.
 */
import {
  ProgressEventBus,
  buildRepoSnapshot,
  getCatalog,
  recommendedPathId,
  requiredFiles,
  summarizePath,
  validateExercise,
  INSPECTION_COMMANDS,
  type LessonExercise,
  type LessonDefinition,
  type ProgressEvent,
  type RepoStateSnapshot,
  type ValidationCheck,
} from '@ezgit/learning-engine';
import type {
  ExerciseValidationResult,
  LearningProfile,
  LearningProgressSummary,
  LessonProgress,
  UserLevel,
} from '@ezgit/shared-types';

import type {
  Database,
  LearningProfileRecord,
  LessonProgressRecord,
  LessonProgressRowStatus,
} from '../db/database.port.js';
import type { ExecutionPort } from '../execution/execution.service.js';

export class LearningError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'LearningError';
    this.code = code;
    this.status = status;
  }
}

export interface LearningServiceOptions {
  eventBus?: ProgressEventBus;
}

export class LearningService {
  readonly #database: Database;
  readonly #execution: ExecutionPort;
  readonly #events: ProgressEventBus;

  constructor(database: Database, execution: ExecutionPort, options: LearningServiceOptions = {}) {
    this.#database = database;
    this.#execution = execution;
    this.#events = options.eventBus ?? new ProgressEventBus();
  }

  /** Gamification extension point (task §11) — subscribe to progress events. */
  get events(): ProgressEventBus {
    return this.#events;
  }

  async getSummary(userId: string): Promise<LearningProgressSummary> {
    const profileRow = await this.#database.getLearningProfile(userId);
    const rows = await this.#database.listLessonProgress(userId);
    const completedLessonIds = rows
      .filter((row) => row.status === 'completed')
      .map((row) => row.lessonId);
    const completedExerciseIds = rows.flatMap((row) => row.completedExerciseIds);
    const catalog = getCatalog();
    const pathId = recommendedPathId(profileRow?.level ?? 'beginner');
    const pathSummary = summarizePath(catalog.lessons, pathId, completedLessonIds);
    const lastActivityAt =
      rows.length === 0
        ? null
        : (rows
            .map((row) => row.updatedAt)
            .sort((a, b) => b.getTime() - a.getTime())[0]
            ?.toISOString() ?? null);
    const completedStepIdsByLesson: Record<string, string[]> = {};
    for (const row of rows) {
      completedStepIdsByLesson[row.lessonId] = row.completedStepIds;
    }
    return {
      profile: profileRow === null ? null : toProfileDto(profileRow),
      completedLessonIds: [...new Set(completedLessonIds)],
      completedStepIdsByLesson,
      completedExerciseIds: [...new Set(completedExerciseIds)],
      percentComplete: pathSummary.percentComplete,
      lastActivityAt,
    };
  }

  /** Onboarding level selection (task §2) — also used for changing level. */
  async setLevel(userId: string, level: UserLevel): Promise<LearningProfile> {
    const record = await this.#database.upsertLearningProfile(userId, { level });
    return toProfileDto(record);
  }

  /** Remember where the learner is (resume support, task §9). */
  async selectLesson(userId: string, lessonId: string): Promise<LearningProfile> {
    this.#requireLesson(lessonId);
    const existing = await this.#database.getLearningProfile(userId);
    const record = await this.#database.upsertLearningProfile(userId, {
      level: existing?.level ?? 'beginner',
      currentLessonId: lessonId,
    });
    return toProfileDto(record);
  }

  /** Marks a guided step complete (idempotent union). */
  async completeStep(
    userId: string,
    projectId: string,
    lessonId: string,
    stepId: string,
  ): Promise<LessonProgress> {
    await this.#requireProject(userId, projectId);
    const lesson = this.#requireLesson(lessonId);
    if (!lesson.steps.some((step) => step.id === stepId)) {
      throw new LearningError('VALIDATION_FAILED', `unknown step ${stepId}`, 400);
    }
    const existing = await this.#database.getLessonProgress(userId, projectId, lessonId);
    const stepIds = [...new Set([...(existing?.completedStepIds ?? []), stepId])];
    const record = await this.#database.upsertLessonProgress({
      userId,
      projectId,
      lessonId,
      status: this.#lessonStatus(lesson, stepIds, existing?.completedExerciseIds ?? []),
      completedStepIds: stepIds,
      completedExerciseIds: existing?.completedExerciseIds ?? [],
    });
    this.#events.emit({
      kind: 'lesson-step-completed',
      userId,
      lessonId,
      stepId,
      at: new Date().toISOString(),
    });
    return toProgressDto(record);
  }

  /**
   * Validates one exercise against REAL repository state and persists the
   * result when it passes (task §7).
   */
  async validateExerciseForUser(
    userId: string,
    projectId: string,
    lessonId: string,
    exerciseId: string,
  ): Promise<ExerciseValidationResult> {
    const lesson = this.#requireLesson(lessonId);
    const exercise = lesson.exercises.find((candidate) => candidate.id === exerciseId);
    if (exercise === undefined) {
      throw new LearningError('NOT_FOUND', `unknown exercise ${exerciseId}`, 404);
    }
    await this.#requireProject(userId, projectId);

    const snapshot = await this.captureRepoState(userId, projectId);
    const contents: Record<string, string> = {};
    for (const path of requiredFiles(exercise.validation as ValidationCheck[])) {
      const preview = await this.#execution.readFile(userId, projectId, path).catch(() => null);
      if (preview !== null) contents[path] = preview.content;
    }

    const result = validateExercise(exercise.validation as ValidationCheck[], snapshot, contents);

    if (result.passed) {
      const existing = await this.#database.getLessonProgress(userId, projectId, lessonId);
      const exerciseIds = [...new Set([...(existing?.completedExerciseIds ?? []), exerciseId])];
      const record = await this.#database.upsertLessonProgress({
        userId,
        projectId,
        lessonId,
        status: this.#lessonStatus(lesson, existing?.completedStepIds ?? [], exerciseIds),
        completedStepIds: existing?.completedStepIds ?? [],
        completedExerciseIds: exerciseIds,
      });
      void record;
      this.#events.emit({
        kind: 'exercise-completed',
        userId,
        lessonId,
        exerciseId,
        at: new Date().toISOString(),
      });
      if (exerciseIds.length >= lesson.exercises.length) {
        this.#events.emit({
          kind: 'lesson-completed',
          userId,
          lessonId,
          at: new Date().toISOString(),
        });
      }
    }

    return {
      lessonId,
      exerciseId,
      passed: result.passed,
      checks: result.checks.map((check) => ({
        type: check.type,
        passed: check.passed,
        detail: check.detail,
      })),
    };
  }

  /**
   * Captures a real repository snapshot through the engine (fixed inspection
   * command set — `@ezgit/learning-engine` parsers consume exactly these).
   */
  async captureRepoState(userId: string, projectId: string): Promise<RepoStateSnapshot> {
    const outputs: Record<string, string> = {};
    for (const [key, args] of Object.entries(INSPECTION_COMMANDS)) {
      const result = await this.#execution
        .runCommand(userId, projectId, [...args])
        .catch(() => null);
      outputs[key] = result?.output?.stdout ?? '';
    }
    return buildRepoSnapshot({
      log: outputs['log'] ?? '',
      status: outputs['status'] ?? '',
      branches: outputs['branches'] ?? '',
      headBranch: outputs['headBranch'] ?? '',
      headCommit: outputs['headCommit'] ?? '',
      stash: outputs['stash'] ?? '',
      remotes: outputs['remotes'] ?? '',
      tags: outputs['tags'] ?? '',
      files: outputs['files'] ?? '',
    });
  }

  /** Object-level authorization (docs/SECURITY.md §5) on every project write. */
  async #requireProject(userId: string, projectId: string): Promise<void> {
    const project = await this.#database.findProjectForUser(userId, projectId);
    if (project === null) {
      throw new LearningError('NOT_FOUND', 'Project not found', 404);
    }
  }

  #requireLesson(lessonId: string): LessonDefinition {
    const lesson = getCatalog().lessons.find((candidate) => candidate.id === lessonId);
    if (lesson === undefined) {
      throw new LearningError('NOT_FOUND', `unknown lesson ${lessonId}`, 404);
    }
    return lesson;
  }

  /**
   * Lesson status: `completed` once every exercise has validated against real
   * repository state (exercises are the graded work; steps are reading
   * guides). Any activity marks the lesson `in-progress`.
   */
  #lessonStatus(
    lesson: LessonDefinition,
    stepIds: string[],
    exerciseIds: string[],
  ): LessonProgressRowStatus {
    const allExercises =
      lesson.exercises.length > 0 && exerciseIds.length >= lesson.exercises.length;
    if (allExercises) return 'completed';
    if (stepIds.length > 0 || exerciseIds.length > 0) return 'in-progress';
    return 'not-started';
  }
}

function toProfileDto(record: LearningProfileRecord): LearningProfile {
  return {
    userId: record.userId,
    level: record.level,
    currentLessonId: record.currentLessonId,
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toProgressDto(record: LessonProgressRecord): LessonProgress {
  return {
    id: record.id,
    userId: record.userId,
    projectId: record.projectId,
    lessonId: record.lessonId,
    status: record.status,
    completedStepIds: record.completedStepIds,
    completedExerciseIds: record.completedExerciseIds,
    updatedAt: record.updatedAt.toISOString(),
  };
}

export type { LessonExercise, ProgressEvent };
