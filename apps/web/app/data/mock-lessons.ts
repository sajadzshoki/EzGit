/**
 * Development lesson fixtures (new LessonDefinition schema). The product
 * loads real content from `@ezgit/learning-engine`'s catalog — these fixtures
 * exist for `MockLearningRepository` (docs sidebar mocks + component specs).
 */
import type { LessonDefinition, LearningPath } from '@ezgit/learning-engine';

export const MOCK_PATHS: LearningPath[] = [
  {
    id: 'mock-path',
    level: 'beginner',
    title: { en: 'Beginner Path', fa: 'مسیر مبتدی' },
    description: { en: 'Test content', fa: 'محتوای آزمایشی' },
    lessonIds: ['first-commit', 'branches-intro'],
  },
  {
    id: 'mock-path-intermediate',
    level: 'intermediate',
    title: { en: 'Intermediate Path', fa: 'مسیر متوسط' },
    description: { en: 'Test content', fa: 'محتوای آزمایشی' },
    lessonIds: [],
  },
  {
    id: 'mock-path-advanced',
    level: 'advanced',
    title: { en: 'Advanced Path', fa: 'مسیر پیشرفته' },
    description: { en: 'Test content', fa: 'محتوای آزمایشی' },
    lessonIds: [],
  },
];

function lesson(
  partial: Partial<LessonDefinition> & Pick<LessonDefinition, 'id' | 'order' | 'title' | 'summary'>,
): LessonDefinition {
  return {
    slug: partial.id,
    level: 'beginner',
    pathId: 'mock-path',
    estimatedMinutes: 8,
    objectives: [{ en: 'Learn the basics', fa: 'پایه‌ها را یاد بگیرید' }],
    explanation: {
      en: 'A commit is a snapshot of your project with a message describing the change.',
      fa: 'کامیت یک نقطه ذخیره از پروژه است با پیامی که تغییر را توضیح می‌دهد.',
    },
    whenToUse: {
      en: 'Use it when you want to save progress with a clear message.',
      fa: 'زمانی که می‌خواهید پیشرفت را با پیامی روشن ذخیره کنید.',
    },
    syntax: 'git commit -m "message"',
    examples: [
      {
        command: 'git commit -m "Add login form"',
        explanation: { en: 'Commits staged files', fa: 'فایل‌های استیج‌شده را کامیت می‌کند' },
        expectedOutput: '1 file changed',
      },
    ],
    steps: [
      {
        id: 'step-1',
        title: { en: 'Check the status', fa: 'وضعیت را بررسی کنید' },
        body: { en: 'See what changed.', fa: 'ببینید چه تغییری کرده است.' },
        commandSuggestions: ['git status'],
        expectedOutcome: { en: 'A file list appears', fa: 'فهرست فایل‌ها نمایش داده می‌شود' },
      },
      {
        id: 'step-2',
        title: { en: 'Add your file', fa: 'فایل را اضافه کنید' },
        body: { en: 'Stage the change.', fa: 'تغییر را استیج کنید.' },
        commandSuggestions: ['git add .'],
      },
      {
        id: 'step-3',
        title: { en: 'Commit', fa: 'کامیت' },
        body: { en: 'Save the snapshot.', fa: 'نقطه ذخیره بسازید.' },
        commandSuggestions: ['git commit -m "Initial commit"'],
      },
      {
        id: 'step-4',
        title: { en: 'Review the log', fa: 'تاریخچه را ببینید' },
        body: { en: 'Confirm your commit.', fa: 'کامیت خود را تأیید کنید.' },
        commandSuggestions: ['git log --oneline'],
      },
    ],
    exercises: [
      {
        id: 'ex1',
        task: { en: 'Commit a change mentioning login.', fa: 'تغییری حاوی login کامیت کنید.' },
        hints: [{ en: 'Use git commit -m', fa: 'از git commit -m استفاده کنید' }],
        criteria: {
          en: 'A commit whose message mentions login exists.',
          fa: 'کامیتی با پیام حاوی login وجود داشته باشد.',
        },
        validation: [{ type: 'commit-exists', message: 'login' }],
      },
    ],
    commandIds: ['git-add', 'git-commit'],
    commonMistakes: [
      {
        mistake: { en: 'Committing without staging', fa: 'کامیت بدون استیج' },
        correction: { en: 'Run git add first', fa: 'ابتدا git add بزنید' },
      },
    ],
    visualization: { kind: 'commit-graph', commandIds: ['git-log'] },
    ...partial,
  };
}

export const MOCK_LESSONS: LessonDefinition[] = [
  lesson({
    id: 'first-commit',
    order: 1,
    title: { en: 'Your First Commit', fa: 'اولین کامیت شما' },
    summary: {
      en: 'Save a snapshot of your project with git commit.',
      fa: 'با git commit یک نقطه ذخیره از پروژه بسازید.',
    },
  }),
  lesson({
    id: 'branches-intro',
    order: 2,
    title: { en: 'Branches', fa: 'شاخه‌ها' },
    summary: { en: 'Work in parallel with branches.', fa: 'با شاخه‌ها موازی کار کنید.' },
  }),
];
