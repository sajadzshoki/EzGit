import { describe, expect, it } from 'vitest';

import sampleCommand from '../content/examples/git-status.command.json' with { type: 'json' };

import type { CommandDefinition, LocalizedText } from './content-types.js';
import { COMMAND_CATEGORIES } from './content-types.js';

/**
 * The example content file must stay conformant with the content schema.
 * JSON imports widen string literals, so conformance is enforced here by a
 * cast + structural runtime assertions — the same pattern the content
 * pipeline will use at load time in Phase 4 (docs/LEARNING-SYSTEM.md §8).
 */
const command = sampleCommand as CommandDefinition;

function expectLocalizedText(text: LocalizedText, label: string): void {
  expect(typeof text.en, `${label}.en`).toBe('string');
  expect(text.en.length, `${label}.en`).toBeGreaterThan(0);
}

describe('content schema', () => {
  it('accepts the example command definition', () => {
    expect(command.id).toBe('git-status');
    expect(command.name).toBe('git status');
    expect(command.syntax.length).toBeGreaterThan(0);
    expectLocalizedText(command.summary, 'summary');
    expectLocalizedText(command.explanation, 'explanation');
    expectLocalizedText(command.whenToUse, 'whenToUse');
    expectLocalizedText(command.expectedEffect, 'expectedEffect');
    expect(command.summary.fa).toBeDefined();
  });

  it('uses only known command categories', () => {
    expect(COMMAND_CATEGORIES).toContain(command.category);
  });

  it('has well-formed examples and relations', () => {
    expect(command.examples.length).toBeGreaterThan(0);
    for (const example of command.examples) {
      expect(example.command.length, 'example.command').toBeGreaterThan(0);
      expectLocalizedText(example.explanation, 'example.explanation');
      expectLocalizedText(example.expected, 'example.expected');
    }
    expect(Array.isArray(command.relatedCommandIds)).toBe(true);
    expect(Array.isArray(command.relatedLessonIds)).toBe(true);
  });
});
