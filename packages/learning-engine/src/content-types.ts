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
  /** Frequent errors with causes and fixes (task §5 "common errors"). */
  commonErrors: CommandCommonError[];
  relatedLessonIds: string[];
}

/** One common error entry in a command doc. */
export interface CommandCommonError {
  /** The error message exactly as git prints it (verbatim, untranslated). */
  error: string;
  /** Localized explanation of the fix. */
  fix: LocalizedText;
}

/** One guided step inside a lesson. */
export interface LessonStep {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  /** Suggested command(s) the learner can run from this step (argv examples). */
  commandSuggestions?: string[];
  expectedOutcome?: string | LocalizedText;
}

/** A practical example inside a lesson (task: "practical examples"). */
export interface LessonExample {
  /** Command line exactly as typed (LTR, untranslated). */
  command: string;
  explanation: LocalizedText;
  /** Expected terminal output or repository state change (verbatim output is untranslated). */
  expectedOutput: string | LocalizedText;
}

/** A frequent learner mistake and its correction (task: "common mistakes"). */
export interface CommonMistake {
  mistake: LocalizedText;
  correction: LocalizedText;
}

/**
 * One repository-state validation check (docs/LEARNING-SYSTEM.md §6).
 * Exercises are validated against REAL repository state inspected through the
 * execution engine — never against "did the user type command X".
 */
export type ValidationCheck =
  | { type: 'commit-exists'; message?: string }
  | { type: 'commit-count-at-least'; count: number }
  | { type: 'branch-exists'; name: string }
  | { type: 'branch-not-exists'; name: string }
  | { type: 'head-on-branch'; name: string }
  | { type: 'head-detached' }
  | { type: 'file-exists'; path: string }
  | { type: 'file-contains'; path: string; contains: string }
  | { type: 'file-staged'; path?: string }
  | { type: 'file-modified'; path?: string }
  | { type: 'working-tree-clean' }
  | { type: 'has-untracked' }
  | { type: 'no-untracked' }
  | { type: 'stash-count-at-least'; count: number }
  | { type: 'stash-empty' }
  | { type: 'remote-exists'; name: string }
  | { type: 'tag-exists'; name: string }
  | { type: 'has-merge-conflict' };

/**
 * One exercise with an explicit task, optional hints, and validation rules
 * evaluated against actual repository state (task §7).
 */
export interface LessonExercise {
  id: string;
  task: LocalizedText;
  hints: LocalizedText[];
  /** Human-readable completion criteria (shown before validation). */
  criteria: LocalizedText;
  /** ALL checks must pass against real repository state. */
  validation: ValidationCheck[];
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
  /** Short introduction. */
  summary: LocalizedText;
  estimatedMinutes: number;
  /** Learning objectives. */
  objectives: LocalizedText[];
  /** Full explanation of the concept/commands. */
  explanation: LocalizedText;
  whenToUse: LocalizedText;
  /** Command syntax template(s), LTR. */
  syntax: string;
  /** Practical examples with expected output. */
  examples: LessonExample[];
  /** Guided steps. */
  steps: LessonStep[];
  /** Practical exercises validated against real repository state. */
  exercises: LessonExercise[];
  /** Related command ids (command documentation cross-links). */
  commandIds: string[];
  commonMistakes: CommonMistake[];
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
