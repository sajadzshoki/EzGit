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
  status: LessonProgressStatus;
  /** Ordered step ids the user has completed. */
  completedStepIds: string[];
  updatedAt: string;
}

/** Aggregate progress for one learning path, shown on the dashboard. */
export interface LearningPathProgress {
  pathId: string;
  level: UserLevel;
  completedLessonIds: string[];
  totalLessons: number;
}

/** Per-user settings editable from the account menu. */
export interface UserPreferences {
  preferredLocale: Locale;
  themePreference: ThemePreference;
  /** Panel/terminal layout preferences; extended as the UI grows. */
  sidebarCollapsed: boolean;
  docsPanelOpen: boolean;
}
