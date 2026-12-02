/**
 * User-facing learning progress records.
 *
 * The *content* schema (lessons, steps, command catalog) lives in
 * `@ezgit/learning-engine`; this module only describes what the API persists
 * per user. See docs/LEARNING-SYSTEM.md and docs/DATABASE.md.
 */

import type { Id } from './domain.js';
import type { Locale, ThemePreference, UserLevel } from './platform.js';

export type LessonProgressStatus = 'not-started' | 'in-progress' | 'completed';

export interface LessonProgress {
  id: Id;
  userId: Id;
  /** Lesson id from the content catalog (`@ezgit/learning-engine`). */
  lessonId: string;
  /** Progress is scoped to the tutorial project it was earned in. */
  projectId: Id;
  status: LessonProgressStatus;
  /** Ordered step ids the user has completed. */
  completedStepIds: string[];
  /** Exercise ids validated against real repository state. */
  completedExerciseIds: string[];
  updatedAt: string;
}

/**
 * Learning profile — level selection + resume position (task §2, §9).
 * Created on onboarding; `GET /learning/profile` returns null-shaped data
 * until the user picks a level.
 */
export interface LearningProfile {
  userId: Id;
  level: UserLevel;
  /** Lesson to resume (most recently active). */
  currentLessonId: string | null;
  updatedAt: string;
}

/** Aggregate progress response (task §9). */
export interface LearningProgressSummary {
  profile: LearningProfile | null;
  completedLessonIds: string[];
  /** Completed step ids per lesson id (for step-level UI). */
  completedStepIdsByLesson: Record<Id, string[]>;
  completedExerciseIds: string[];
  /** 0–100 over the recommended path (or all paths when no level yet). */
  percentComplete: number;
  lastActivityAt: string | null;
}

/** One validation check outcome (mirrors `@ezgit/learning-engine`). */
export interface ExerciseCheckResult {
  type: string;
  passed: boolean;
  detail: string;
}

/** Result of validating one exercise against real repository state. */
export interface ExerciseValidationResult {
  lessonId: string;
  exerciseId: string;
  passed: boolean;
  checks: ExerciseCheckResult[];
}

/** Aggregate progress for one learning path, shown on the dashboard. */
export interface LearningPathProgress {
  pathId: string;
  level: UserLevel;
  completedLessonIds: string[];
  totalLessons: number;
}

/** Per-user settings editable from the account menu. Persisted as the
 *  `UserPreferences` table (docs/DATABASE.md §2). */
export interface UserPreferences {
  userId: Id;
  preferredLocale: Locale;
  themePreference: ThemePreference;
  /** Panel/terminal layout preferences; extended as the UI grows. */
  sidebarCollapsed: boolean;
  docsPanelOpen: boolean;
  level: UserLevel;
  /** Sidebar "active project"; null when no project is selected. */
  activeProjectId: Id | null;
}
