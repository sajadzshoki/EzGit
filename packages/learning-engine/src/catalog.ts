/**
 * Content catalog loader + structural/referential validation
 * (docs/LEARNING-SYSTEM.md §8). The catalog is authored as JSON under
 * `content/` and loaded here; validation runs in tests (CI) and can run at
 * boot. Adding a lesson or command = adding JSON (no UI changes).
 */

import type {
  CommandDefinition,
  ContentCatalog,
  LessonDefinition,
  LocalizedText,
} from './content-types.js';
import { COMMAND_CATEGORIES } from './content-types.js';

import commandsJson from '../content/catalog/commands.json' with { type: 'json' };
import pathsJson from '../content/catalog/paths.json' with { type: 'json' };
import beginnerLessonsJson from '../content/catalog/beginner.lessons.json' with { type: 'json' };
import intermediateLessonsJson from '../content/catalog/intermediate.lessons.json' with { type: 'json' };
import advancedLessonsJson from '../content/catalog/advanced.lessons.json' with { type: 'json' };

export interface CatalogIssue {
  /** `lesson:git-commit` / `command:git-status` / `path:beginner-path`. */
  subject: string;
  message: string;
}

function isLocalizedText(
  value: unknown,
  label: string,
  issues: CatalogIssue[],
  subject: string,
): boolean {
  const text = value as LocalizedText | undefined;
  if (text === undefined || typeof text.en !== 'string' || text.en.trim().length === 0) {
    issues.push({ subject, message: `${label}: missing English text` });
    return false;
  }
  return true;
}

/** Structural + referential integrity validation (CI check). */
export function validateCatalog(catalog: ContentCatalog): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  const lessonIds = new Set(catalog.lessons.map((l) => l.id));
  const commandIds = new Set(catalog.commands.map((c) => c.id));
  const pathIds = new Set(catalog.paths.map((p) => p.id));

  for (const path of catalog.paths) {
    const subject = `path:${path.id}`;
    isLocalizedText(path.title, 'title', issues, subject);
    isLocalizedText(path.description, 'description', issues, subject);
    for (const lessonId of path.lessonIds) {
      if (!lessonIds.has(lessonId)) {
        issues.push({ subject, message: `unknown lesson id ${lessonId}` });
      }
    }
  }

  for (const lesson of catalog.lessons) {
    const subject = `lesson:${lesson.id}`;
    if (lesson.id !== lesson.slug.replace(/^lesson-/, '') && lesson.slug === '') {
      issues.push({ subject, message: 'empty slug' });
    }
    if (!pathIds.has(lesson.pathId)) {
      issues.push({ subject, message: `unknown pathId ${lesson.pathId}` });
    }
    isLocalizedText(lesson.title, 'title', issues, subject);
    isLocalizedText(lesson.summary, 'summary', issues, subject);
    isLocalizedText(lesson.explanation, 'explanation', issues, subject);
    isLocalizedText(lesson.whenToUse, 'whenToUse', issues, subject);
    if (lesson.syntax.trim().length === 0) issues.push({ subject, message: 'empty syntax' });
    if (lesson.objectives.length === 0) issues.push({ subject, message: 'no objectives' });
    lesson.objectives.forEach((objective, i) =>
      isLocalizedText(objective, `objectives[${i}]`, issues, subject),
    );
    if (lesson.examples.length === 0) issues.push({ subject, message: 'no examples' });
    if (lesson.steps.length === 0) issues.push({ subject, message: 'no steps' });
    if (lesson.exercises.length === 0) issues.push({ subject, message: 'no exercises' });

    for (const exercise of lesson.exercises) {
      if (exercise.validation.length === 0) {
        issues.push({ subject, message: `exercise ${exercise.id}: no validation checks` });
      }
      isLocalizedText(exercise.task, `exercise ${exercise.id} task`, issues, subject);
      isLocalizedText(exercise.criteria, `exercise ${exercise.id} criteria`, issues, subject);
    }
    for (const commandId of lesson.commandIds) {
      if (!commandIds.has(commandId)) {
        issues.push({ subject, message: `unknown command id ${commandId}` });
      }
    }
  }

  for (const command of catalog.commands) {
    const subject = `command:${command.id}`;
    if (!COMMAND_CATEGORIES.includes(command.category)) {
      issues.push({ subject, message: `unknown category ${command.category}` });
    }
    isLocalizedText(command.summary, 'summary', issues, subject);
    isLocalizedText(command.explanation, 'explanation', issues, subject);
    isLocalizedText(command.whenToUse, 'whenToUse', issues, subject);
    isLocalizedText(command.expectedEffect, 'expectedEffect', issues, subject);
    if (command.examples.length === 0) issues.push({ subject, message: 'no examples' });
    for (const related of command.relatedCommandIds) {
      if (!commandIds.has(related)) {
        issues.push({ subject, message: `unknown relatedCommandId ${related}` });
      }
    }
    for (const lessonId of command.relatedLessonIds) {
      if (!lessonIds.has(lessonId)) {
        issues.push({ subject, message: `unknown relatedLessonId ${lessonId}` });
      }
    }
  }

  return issues;
}

/** Loads the authored content catalog (typed JSON imports). */
export function loadCatalog(): ContentCatalog {
  return {
    paths: pathsJson as ContentCatalog['paths'],
    lessons: [
      ...(beginnerLessonsJson as LessonDefinition[]),
      ...(intermediateLessonsJson as LessonDefinition[]),
      ...(advancedLessonsJson as LessonDefinition[]),
    ],
    commands: commandsJson as CommandDefinition[],
  };
}

let cached: ContentCatalog | null = null;

/** Memoized accessor for app runtimes. */
export function getCatalog(): ContentCatalog {
  cached ??= loadCatalog();
  return cached;
}
