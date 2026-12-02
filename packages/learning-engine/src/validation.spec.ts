/**
 * Validation evaluator tests — exercise checks against real repository state
 * (task §7: "validation inspects actual repository state").
 */
import { describe, expect, it } from 'vitest';

import type { RepoStateSnapshot } from './repo-state.js';
import { evaluateCheck, requiredFiles, validateExercise } from './validation.js';

function snapshot(overrides: Partial<RepoStateSnapshot> = {}): RepoStateSnapshot {
  return {
    commits: [
      {
        hash: 'a1b2c3',
        authorName: 'Ada',
        authorEmail: 'ada@example.com',
        subject: 'Add EZgit notes',
      },
    ],
    branches: ['main', 'feature'],
    headBranch: 'main',
    headCommit: 'a1b2c3',
    status: [
      {
        code: 'M ',
        path: 'README.md',
        staged: true,
        unstaged: false,
        untracked: false,
        conflicted: false,
      },
    ],
    stashCount: 0,
    remotes: ['origin'],
    tags: [],
    files: ['README.md'],
    untrackedFiles: [],
    conflictFiles: [],
    hasMergeConflict: false,
    ...overrides,
  };
}

describe('evaluateCheck', () => {
  it('commit-exists matches on message substring (case-insensitive)', () => {
    expect(evaluateCheck({ type: 'commit-exists', message: 'ezgit' }, snapshot()).passed).toBe(
      true,
    );
    expect(evaluateCheck({ type: 'commit-exists', message: 'login' }, snapshot()).passed).toBe(
      false,
    );
    expect(evaluateCheck({ type: 'commit-exists' }, snapshot()).passed).toBe(true);
  });

  it('branch existence and HEAD position checks', () => {
    expect(evaluateCheck({ type: 'branch-exists', name: 'feature' }, snapshot()).passed).toBe(true);
    expect(evaluateCheck({ type: 'branch-not-exists', name: 'ghost' }, snapshot()).passed).toBe(
      true,
    );
    expect(evaluateCheck({ type: 'head-on-branch', name: 'main' }, snapshot()).passed).toBe(true);
    expect(evaluateCheck({ type: 'head-detached' }, snapshot()).passed).toBe(false);
  });

  it('working-tree, stash, remote, tag and conflict checks', () => {
    expect(evaluateCheck({ type: 'working-tree-clean' }, snapshot()).passed).toBe(false);
    expect(evaluateCheck({ type: 'working-tree-clean' }, snapshot({ status: [] })).passed).toBe(
      true,
    );
    expect(evaluateCheck({ type: 'has-untracked' }, snapshot()).passed).toBe(false);
    expect(evaluateCheck({ type: 'stash-count-at-least', count: 1 }, snapshot()).passed).toBe(
      false,
    );
    expect(evaluateCheck({ type: 'remote-exists', name: 'origin' }, snapshot()).passed).toBe(true);
    expect(evaluateCheck({ type: 'tag-exists', name: 'v1' }, snapshot()).passed).toBe(false);
    expect(evaluateCheck({ type: 'has-merge-conflict' }, snapshot()).passed).toBe(false);
    expect(
      evaluateCheck({ type: 'has-merge-conflict' }, snapshot({ hasMergeConflict: true })).passed,
    ).toBe(true);
  });

  it('every check reports a human-readable detail', () => {
    const result = evaluateCheck({ type: 'commit-exists', message: 'x' }, snapshot());
    expect(result.detail.length).toBeGreaterThan(0);
  });
});

describe('validateExercise + requiredFiles', () => {
  it('passes only when ALL checks pass (file-contents aware)', () => {
    const contents = { 'hello.txt': 'hello EZgit' };
    const result = validateExercise(
      [
        { type: 'commit-exists', message: 'EZgit' },
        { type: 'file-contains', path: 'hello.txt', contains: 'EZgit' },
      ],
      snapshot(),
      contents,
    );
    expect(result.passed).toBe(true);
    expect(result.checks).toHaveLength(2);

    const failing = validateExercise(
      [
        { type: 'commit-exists', message: 'EZgit' },
        { type: 'file-contains', path: 'hello.txt', contains: 'goodbye' },
        { type: 'branch-exists', name: 'ghost' },
      ],
      snapshot(),
      contents,
    );
    expect(failing.passed).toBe(false);
    expect(failing.checks.filter((c) => !c.passed)).toHaveLength(2);
  });

  it('lists file paths that need contents', () => {
    expect(
      requiredFiles([
        { type: 'file-contains', path: 'a.txt', contains: 'x' },
        { type: 'file-staged', path: 'b.txt' },
        { type: 'commit-exists' },
      ]),
    ).toEqual(['a.txt', 'b.txt']);
  });
});
