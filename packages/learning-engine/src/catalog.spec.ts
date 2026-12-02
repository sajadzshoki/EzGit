/**
 * Full-catalog conformance + referential integrity (docs/LEARNING-SYSTEM.md §8,
 * task §12 "learning content validation", "Persian and English content").
 */
import { describe, expect, it } from 'vitest';

import { getCatalog, validateCatalog } from './catalog.js';
import { COMMAND_CATEGORIES } from './content-types.js';
import type { LessonDefinition, LocalizedText } from './content-types.js';

const catalog = getCatalog();

function expectBilingual(text: LocalizedText, label: string): void {
  expect(text.en.trim().length, `${label}.en`).toBeGreaterThan(0);
  expect(typeof text.fa, `${label}.fa`).toBe('string');
  expect((text.fa ?? '').trim().length, `${label}.fa`).toBeGreaterThan(0);
}

describe('content catalog', () => {
  it('passes structural + referential validation with zero issues', () => {
    expect(validateCatalog(catalog)).toEqual([]);
  });

  it('has three paths with the mandated topic coverage', () => {
    expect(catalog.paths.map((p) => p.id)).toEqual([
      'beginner-path',
      'intermediate-path',
      'advanced-path',
    ]);
    // Task §3 topic lists are covered lesson-for-lesson.
    expect(catalog.lessons.filter((l) => l.pathId === 'beginner-path')).toHaveLength(10);
    expect(catalog.lessons.filter((l) => l.pathId === 'intermediate-path')).toHaveLength(11);
    expect(catalog.lessons.filter((l) => l.pathId === 'advanced-path')).toHaveLength(11);
  });

  it('every lesson is bilingual across all human-readable fields', () => {
    for (const lesson of catalog.lessons) {
      const label = `lesson:${lesson.id}`;
      expectBilingual(lesson.title, `${label}.title`);
      expectBilingual(lesson.summary, `${label}.summary`);
      expectBilingual(lesson.explanation, `${label}.explanation`);
      expectBilingual(lesson.whenToUse, `${label}.whenToUse`);
      lesson.objectives.forEach((o, i) => expectBilingual(o, `${label}.objectives[${i}]`));
      lesson.steps.forEach((step) => {
        expectBilingual(step.title, `${label}.step ${step.id} title`);
        expectBilingual(step.body, `${label}.step ${step.id} body`);
      });
      lesson.exercises.forEach((exercise) => {
        expectBilingual(exercise.task, `${label}.exercise ${exercise.id} task`);
        expectBilingual(exercise.criteria, `${label}.exercise ${exercise.id} criteria`);
      });
      lesson.commonMistakes.forEach((m, i) => {
        expectBilingual(m.mistake, `${label}.mistakes[${i}].mistake`);
        expectBilingual(m.correction, `${label}.mistakes[${i}].correction`);
      });
    }
  });

  it('every command doc is bilingual with examples and common errors', () => {
    for (const command of catalog.commands) {
      const label = `command:${command.id}`;
      expectBilingual(command.summary, `${label}.summary`);
      expectBilingual(command.explanation, `${label}.explanation`);
      expectBilingual(command.whenToUse, `${label}.whenToUse`);
      expectBilingual(command.expectedEffect, `${label}.expectedEffect`);
      expect(command.examples.length, `${label}.examples`).toBeGreaterThan(0);
      expect(command.commonErrors.length, `${label}.commonErrors`).toBeGreaterThan(0);
      expect(COMMAND_CATEGORIES).toContain(command.category);
      for (const risk of command.riskNotes ?? []) {
        expectBilingual(risk, `${label}.risk`);
      }
    }
  });

  it('lessons are ordered uniquely within each path', () => {
    for (const path of catalog.paths) {
      const orders = catalog.lessons
        .filter((l: LessonDefinition) => l.pathId === path.id)
        .map((l) => l.order);
      expect(orders).toEqual([...orders].sort((a, b) => a - b));
      expect(new Set(orders).size).toBe(orders.length);
    }
  });
});
