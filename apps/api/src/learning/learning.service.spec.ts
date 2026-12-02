/**
 * LearningService tests — onboarding/level, resume, step persistence, and
 * exercise validation against REAL repository state (task §7, §9).
 */
import { describe, expect, it } from 'vitest';

import { getCatalog, type RepoStateSnapshot } from '@ezgit/learning-engine';
import type { ExecutionResult, FilePreview, SessionInfo } from '@ezgit/git-core';

import type { ExecutionPort } from '../execution/execution.service.js';
import { FakeDatabase } from '../test-support/fake-database.js';
import { LearningError, LearningService } from './learning.service.js';

/** Builds inspection-command outputs for the given state shape. */
function outputsFor(state: {
  commits?: Array<{ hash: string; subject: string }>;
  branches?: string[];
  headBranch?: string | null;
  statusLines?: string[];
  stashLines?: string[];
  remotes?: string[];
  tags?: string[];
  files?: string[];
}): Record<string, string> {
  const commits = state.commits ?? [];
  return {
    log: commits.map((c) => `${c.hash}\x1fAda\x1fada@example.com\x1f${c.subject}\x1e`).join(''),
    status: (state.statusLines ?? []).join('\n'),
    branches: (state.branches ?? ['main']).join('\n'),
    headBranch: state.headBranch === null ? 'HEAD' : (state.headBranch ?? 'main'),
    headCommit: commits[0]?.hash ?? 'abc123',
    stash: (state.stashLines ?? []).join('\n'),
    remotes: (state.remotes ?? ['origin']).join('\n'),
    tags: (state.tags ?? []).join('\n'),
    files: (state.files ?? ['README.md']).join('\n'),
  };
}

function fakeExecution(outputs: Record<string, string>) {
  const calls: string[][] = [];
  const execution: ExecutionPort = {
    async ensureSession(): Promise<SessionInfo> {
      throw new Error('unused');
    },
    async runCommand(_u, _p, args): Promise<ExecutionResult> {
      calls.push(args);
      const key = Object.entries({
        log: ['log', '--pretty=format:%H%x1f%an%x1f%ae%x1f%s%x1e', '-n', '50'],
        status: ['status', '--porcelain'],
        branches: ['branch', '--format=%(refname:short)'],
        headBranch: ['rev-parse', '--abbrev-ref', 'HEAD'],
        headCommit: ['rev-parse', 'HEAD'],
        stash: ['stash', 'list'],
        remotes: ['remote'],
        tags: ['tag', '--list'],
        files: ['ls-files'],
      }).find(([, expected]) => expected.every((a, i) => args[i] === a))?.[0];
      return {
        commandId: 'cmd',
        exitCode: 0,
        durationMs: 1,
        output: { stdout: outputs[key ?? ''] ?? '', stderr: '' },
      };
    },
    async reset(): Promise<SessionInfo> {
      throw new Error('unused');
    },
    async listFiles() {
      return [];
    },
    async readFile(_u, _p, path): Promise<FilePreview> {
      return { path, content: 'hello EZgit\n', truncated: false };
    },
    async openEvents() {
      return () => undefined;
    },
    async destroy() {
      /* noop */
    },
  };
  return { execution, calls };
}

const catalog = getCatalog();
const commitLesson = catalog.lessons.find((l) => l.id === 'git-commit')!;
const commitExercise = commitLesson.exercises[0]!;

describe('LearningService', () => {
  async function setup(
    outputs = outputsFor({ commits: [{ hash: 'a1b2c3', subject: 'Add EZgit notes' }] }),
  ) {
    const database = new FakeDatabase();
    const fake = fakeExecution(outputs);
    const service = new LearningService(database, fake.execution);
    const user = await database.createUser({ displayName: 'Ada', avatarUrl: null });
    const workspace = await database.createWorkspace(user.id);
    const project = await database.createProject({
      workspaceId: workspace.id,
      name: 'Tutorial 1',
      repoFullName: 'ada/tutorial-1',
      repoUrl: 'https://github.com/ada/tutorial-1.git',
      sequenceNo: 1,
    });
    return { database, service, user, project, fake };
  }

  it('reports a null profile before onboarding', async () => {
    const { service, user } = await setup();
    const summary = await service.getSummary(user.id);
    expect(summary.profile).toBeNull();
    expect(summary.percentComplete).toBe(0);
    expect(summary.lastActivityAt).toBeNull();
  });

  it('persists level selection and supports changing it', async () => {
    const { service, user } = await setup();
    const profile = await service.setLevel(user.id, 'intermediate');
    expect(profile.level).toBe('intermediate');
    const updated = await service.setLevel(user.id, 'advanced');
    expect(updated.level).toBe('advanced');
    const summary = await service.getSummary(user.id);
    expect(summary.profile?.level).toBe('advanced');
  });

  it('remembers the current lesson for resuming', async () => {
    const { service, user } = await setup();
    await service.setLevel(user.id, 'beginner');
    const profile = await service.selectLesson(user.id, 'git-add');
    expect(profile.currentLessonId).toBe('git-add');
  });

  it('persists step completion idempotently and tracks lesson status', async () => {
    const { service, user, project, database } = await setup();
    const step = commitLesson.steps[0]!;
    await service.completeStep(user.id, project.id, commitLesson.id, step.id);
    await service.completeStep(user.id, project.id, commitLesson.id, step.id); // idempotent
    const row = await database.getLessonProgress(user.id, project.id, commitLesson.id);
    expect(row?.completedStepIds).toEqual([step.id]);
    expect(row?.status).toBe('in-progress');
  });

  it('rejects unknown steps and lessons', async () => {
    const { service, user, project } = await setup();
    await expect(
      service.completeStep(user.id, project.id, 'no-such-lesson', 's1'),
    ).rejects.toBeInstanceOf(LearningError);
    await expect(
      service.completeStep(user.id, project.id, commitLesson.id, 'no-such-step'),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('validates an exercise against actual repository state (pass)', async () => {
    const { service, user, project, database } = await setup();
    const result = await service.validateExerciseForUser(
      user.id,
      project.id,
      commitLesson.id,
      commitExercise.id,
    );
    expect(result.passed).toBe(true);
    expect(result.checks.every((c) => c.passed)).toBe(true);

    const row = await database.getLessonProgress(user.id, project.id, commitLesson.id);
    expect(row?.completedExerciseIds).toContain(commitExercise.id);
  });

  it('fails validation when the repository state does NOT match', async () => {
    // The commit exercise demands a message containing "EZgit" — provide one without it.
    const { service, user, project, database } = await setup(
      outputsFor({ commits: [{ hash: 'a1b2c3', subject: 'Unrelated change' }] }),
    );
    const result = await service.validateExerciseForUser(
      user.id,
      project.id,
      commitLesson.id,
      commitExercise.id,
    );
    expect(result.passed).toBe(false);
    expect(result.checks.some((c) => !c.passed)).toBe(true);

    // NOT marked complete just because validation ran (task §7).
    const row = await database.getLessonProgress(user.id, project.id, commitLesson.id);
    expect(row?.completedExerciseIds ?? []).not.toContain(commitExercise.id);
  });

  it('marks a lesson completed when all its exercises validate', async () => {
    const { service, user, project, database } = await setup();
    for (const exercise of commitLesson.exercises) {
      await service.validateExerciseForUser(user.id, project.id, commitLesson.id, exercise.id);
    }
    const row = await database.getLessonProgress(user.id, project.id, commitLesson.id);
    expect(row?.status).toBe('completed');

    const summary = await service.getSummary(user.id);
    expect(summary.completedLessonIds).toContain(commitLesson.id);
    expect(summary.lastActivityAt).not.toBeNull();
  });

  it('emits progress events (gamification extension point)', async () => {
    const { service, user, project } = await setup();
    const kinds: string[] = [];
    service.events.on((event) => kinds.push(event.kind));
    await service.completeStep(user.id, project.id, commitLesson.id, commitLesson.steps[0]!.id);
    await service.validateExerciseForUser(user.id, project.id, commitLesson.id, commitExercise.id);
    expect(kinds).toContain('lesson-step-completed');
    expect(kinds).toContain('exercise-completed');
    expect(kinds).toContain('lesson-completed');
  });

  it('captures a real repository snapshot for visualizations', async () => {
    const { service, user, project, fake } = await setup(
      outputsFor({
        commits: [{ hash: 'a1b2c3', subject: 'First' }],
        branches: ['main', 'feature'],
        statusLines: ['?? notes.md'],
        tags: ['v1'],
      }),
    );
    const snapshot: RepoStateSnapshot = await service.captureRepoState(user.id, project.id);
    expect(snapshot.commits).toHaveLength(1);
    expect(snapshot.branches).toEqual(['main', 'feature']);
    expect(snapshot.untrackedFiles).toEqual(['notes.md']);
    expect(snapshot.tags).toEqual(['v1']);
    // All nine inspection commands ran through the engine.
    expect(fake.calls).toHaveLength(9);
  });
});
