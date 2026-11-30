/**
 * Content schema for the learning system.
 *
 * All learning content (lessons, steps, the Git command catalog) is DATA —
 * JSON/Markdown files under `content/`, loaded by the engine at build/boot
 * time. Content must never be hardcoded in Vue components (docs/LEARNING-SYSTEM.md).
 *
 * Localization: every human-readable string is a `LocalizedText` — English is
 * the source language and always present; Persian is added per string as
 * translation progresses (docs/LOCALIZATION.md).
 */

import type { UserLevel } from '@ezgit/shared-types';

/** English is required; other locales are filled in incrementally. */
export interface LocalizedText {
  en: string;
  fa?: string;
}

/** Command catalog categories (docs/PRD.md §Documentation). */
export type CommandCategory =
  | 'getting-started'
  | 'basic'
  | 'history'
  | 'branching'
  | 'merging'
  | 'remote'
  | 'undoing-changes'
  | 'advanced';

export const COMMAND_CATEGORIES = [
  'getting-started',
  'basic',
  'history',
  'branching',
  'merging',
  'remote',
  'undoing-changes',
  'advanced',
] as const satisfies readonly CommandCategory[];

/** One runnable example attached to a command entry. */
export interface CommandExample {
  /** The command line exactly as the learner would type it (always LTR). */
  command: string;
  explanation: LocalizedText;
  /** Expected output or repository state change, where useful. */
  expected: LocalizedText;
}

/**
 * One entry in the Git command documentation catalog. Entries are searchable
 * and categorized; risk notes are mandatory for destructive operations.
 */
export interface CommandDefinition {
  /** Stable id, e.g. `git-commit`. */
  id: string;
  /** Canonical command name, e.g. `git commit`. */
  name: string;
  category: CommandCategory;
  /** Syntax template with placeholders, e.g. `git commit -m <message>`. */
  syntax: string;
  summary: LocalizedText;
  explanation: LocalizedText;
  whenToUse: LocalizedText;
  examples: CommandExample[];
  /** What changes in the repository (staged files, history, remote). */
  expectedEffect: LocalizedText;
  relatedCommandIds: string[];
  /** Required for destructive commands (reset, rebase -f, push --force, …). */
  riskNotes?: LocalizedText[];
  relatedLessonIds: string[];
}

/** One guided step inside a lesson. */
export interface LessonStep {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  /** Suggested command(s) the learner can run from this step (argv examples). */
  commandSuggestions?: string[];
  expectedOutcome?: LocalizedText;
}

/**
 * Lesson-level concept content shown in the Learn tab (e.g. "What is a
 * Commit?" + "When to use it?") — see the learning-workspace UI reference.
 */
export interface LessonConcept {
  question: LocalizedText;
  answer: LocalizedText;
  whenToUse?: LocalizedText;
}

export type VisualizationKind = 'commit-graph' | 'branch-timeline' | 'working-tree' | 'remote-sync';

/**
 * Declarative request for a visualization in the Visualize tab. The actual
 * state source (live repository vs. modeled fixture) is wired in Phase 4.
 */
export interface VisualizationSpec {
  kind: VisualizationKind;
  /** Command ids whose effects this visualization explains. */
  commandIds: string[];
}

/** A structured lesson (docs/LEARNING-SYSTEM.md §Lesson model). */
export interface LessonDefinition {
  id: string;
  /** URL-safe slug, e.g. `first-commit`. */
  slug: string;
  level: UserLevel;
  pathId: string;
  /** Position within the path (1-based). */
  order: number;
  title: LocalizedText;
  summary: LocalizedText;
  estimatedMinutes: number;
  concept?: LessonConcept;
  steps: LessonStep[];
  commandIds: string[];
  visualization?: VisualizationSpec;
}

/** An ordered learning path for one level. */
export interface LearningPath {
  id: string;
  level: UserLevel;
  title: LocalizedText;
  description: LocalizedText;
  lessonIds: string[];
}

/** The full static content catalog. */
export interface ContentCatalog {
  paths: LearningPath[];
  lessons: LessonDefinition[];
  commands: CommandDefinition[];
}
