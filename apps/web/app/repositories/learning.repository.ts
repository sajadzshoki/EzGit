/**
 * Learning repository — data access seam for lessons and learning paths.
 * Phase 4: `CatalogLearningRepository` reads the real content catalog from
 * `@ezgit/learning-engine` (docs/LEARNING-SYSTEM.md §8) behind the same
 * interface as the mock used by specs and docs mocks.
 */

import { getCatalog, type LearningPath, type LessonDefinition } from '@ezgit/learning-engine';

import { MOCK_LESSONS, MOCK_PATHS } from '~/data/mock-lessons';

export interface LearningRepository {
  paths(): LearningPath[];
  lessons(pathId?: string): LessonDefinition[];
  lessonById(id: string): LessonDefinition | undefined;
}

/** Real content catalog (all paths + lessons), loaded once. */
export class CatalogLearningRepository implements LearningRepository {
  paths(): LearningPath[] {
    return getCatalog().paths.map((p) => ({ ...p }));
  }

  lessons(pathId?: string): LessonDefinition[] {
    const all = [...getCatalog().lessons].sort((a, b) => a.order - b.order);
    return pathId === undefined ? all : all.filter((l) => l.pathId === pathId);
  }

  lessonById(id: string): LessonDefinition | undefined {
    return getCatalog().lessons.find((lesson) => lesson.id === id);
  }
}

export class MockLearningRepository implements LearningRepository {
  constructor(
    private readonly lessonsData: LessonDefinition[] = MOCK_LESSONS,
    private readonly pathsData: LearningPath[] = MOCK_PATHS,
  ) {}

  paths(): LearningPath[] {
    return this.pathsData.map((p) => ({ ...p }));
  }

  lessons(pathId?: string): LessonDefinition[] {
    const all = [...this.lessonsData].sort((a, b) => a.order - b.order);
    return pathId === undefined ? all : all.filter((l) => l.pathId === pathId);
  }

  lessonById(id: string): LessonDefinition | undefined {
    return this.lessonsData.find((l) => l.id === id);
  }
}
