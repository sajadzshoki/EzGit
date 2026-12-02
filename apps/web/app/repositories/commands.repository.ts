/**
 * Command documentation repository — data access seam for the command catalog.
 * Phase 1: mock catalog. Phase 2/4: `ApiCommandRepository` over the REST API.
 */

import { getCatalog, type CommandCategory, type CommandDefinition } from '@ezgit/learning-engine';

import { CATEGORY_ORDER, MOCK_COMMANDS } from '~/data/mock-commands';

/** Category display order (8 categories, docs/PRD.md §3). */
export const COMMAND_CATEGORY_ORDER: CommandCategory[] = CATEGORY_ORDER;

export interface CommandCategoryGroup {
  category: CommandCategory;
  commands: CommandDefinition[];
}

export interface CommandRepository {
  /** Categories in display order with their commands (counts included). */
  categories(): CommandCategoryGroup[];
  byIds(ids: string[]): CommandDefinition[];
  search(query: string): CommandDefinition[];
}

/** Real command docs from the content catalog. */
export class CatalogCommandRepository implements CommandRepository {
  categories(): CommandCategoryGroup[] {
    const all = getCatalog().commands;
    return COMMAND_CATEGORY_ORDER.map((category) => ({
      category,
      commands: all.filter((c) => c.category === category),
    }));
  }

  byIds(ids: string[]): CommandDefinition[] {
    const all = getCatalog().commands;
    return ids
      .map((id) => all.find((c) => c.id === id))
      .filter((c): c is CommandDefinition => c !== undefined);
  }

  search(query: string): CommandDefinition[] {
    const q = query.trim().toLowerCase();
    if (q === '') return [];
    return getCatalog().commands.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.summary.en.toLowerCase().includes(q) ||
        c.summary.fa?.includes(q) === true ||
        c.category.includes(q),
    );
  }
}

export class MockCommandRepository implements CommandRepository {
  constructor(private readonly commands: CommandDefinition[] = MOCK_COMMANDS) {}

  categories(): CommandCategoryGroup[] {
    return CATEGORY_ORDER.map((category) => ({
      category,
      commands: this.commands.filter((c) => c.category === category),
    }));
  }

  byIds(ids: string[]): CommandDefinition[] {
    return ids
      .map((id) => this.commands.find((c) => c.id === id))
      .filter((c): c is CommandDefinition => c !== undefined);
  }

  search(query: string): CommandDefinition[] {
    const q = query.trim().toLowerCase();
    if (q === '') return [];
    return this.commands.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.summary.en.toLowerCase().includes(q) ||
        c.summary.fa?.includes(q) === true ||
        c.category.includes(q),
    );
  }
}
