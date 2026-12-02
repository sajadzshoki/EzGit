/**
 * Progress model helpers + the gamification extension point
 * (task §11: prepare, do not implement). `ProgressEvent`s are emitted on every
 * progress change; a future points/achievements engine subscribes to the same
 * events — no schema changes required later.
 */

import type { UserLevel } from '@ezgit/shared-types';

import type { LessonDefinition } from './content-types.js';

export type ProgressEventKind = 'lesson-completed' | 'lesson-step-completed' | 'exercise-completed';

/** Emitted whenever the learner makes durable progress. */
export interface ProgressEvent {
  kind: ProgressEventKind;
  userId: string;
  lessonId: string;
  stepId?: string;
  exerciseId?: string;
  at: string; // ISO timestamp
}

export type ProgressEventListener = (event: ProgressEvent) => void;

/**
 * Minimal synchronous event bus — the single extension point for future
 * points/achievements/badges/challenges/leaderboards.
 */
export class ProgressEventBus {
  readonly #listeners: ProgressEventListener[] = [];

  on(listener: ProgressEventListener): () => void {
    this.#listeners.push(listener);
    return () => {
      const index = this.#listeners.indexOf(listener);
      if (index >= 0) this.#listeners.splice(index, 1);
    };
  }

  emit(event: ProgressEvent): void {
    for (const listener of this.#listeners) {
      try {
        listener(event);
      } catch {
        // listener failures never break progress persistence
      }
    }
  }
}

/** The path recommended for a level (never exclusive — all paths stay open). */
export function recommendedPathId(level: UserLevel): string {
  return `${level}-path`;
}

/** Lesson ids in learning order for a path. */
export function orderedLessonIds(lessons: LessonDefinition[], pathId: string): string[] {
  return lessons
    .filter((lesson) => lesson.pathId === pathId)
    .sort((a, b) => a.order - b.order)
    .map((lesson) => lesson.id);
}

export interface PathProgressSummary {
  pathId: string;
  totalLessons: number;
  completedLessonIds: string[];
  /** 0–100. */
  percentComplete: number;
}

export function summarizePath(
  lessons: LessonDefinition[],
  pathId: string,
  completedLessonIds: string[],
): PathProgressSummary {
  const ids = orderedLessonIds(lessons, pathId);
  const completed = ids.filter((id) => completedLessonIds.includes(id));
  return {
    pathId,
    totalLessons: ids.length,
    completedLessonIds: completed,
    percentComplete: ids.length === 0 ? 0 : Math.round((completed.length / ids.length) * 100),
  };
}
