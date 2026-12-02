/**
 * Repository-state parsing tests — visualization data comes from REAL git
 * output only (task §8: "never invent state").
 */
import { describe, expect, it } from 'vitest';

import {
  buildRepoSnapshot,
  parseBranchOutput,
  parseHeadBranch,
  parseListOutput,
  parseLogOutput,
  parseStashCount,
  parseStatusOutput,
} from './repo-state.js';

describe('parseLogOutput', () => {
  it('parses record-separator entries into commits', () => {
    const log =
      'abc123\x1fAda\x1fada@example.com\x1fInitial commit\x1edef456\x1fAda\x1fada@example.com\x1fAdd feature\x1e';
    const commits = parseLogOutput(log);
    expect(commits).toHaveLength(2);
    expect(commits[0]).toEqual({
      hash: 'abc123',
      authorName: 'Ada',
      authorEmail: 'ada@example.com',
      subject: 'Initial commit',
    });
    expect(commits[1]?.subject).toBe('Add feature');
  });

  it('returns an empty list for empty output', () => {
    expect(parseLogOutput('')).toEqual([]);
  });
});

describe('parseStatusOutput', () => {
  it('classifies staged, unstaged, untracked and conflicted entries', () => {
    const status = 'M  staged.md\n M unstaged.md\n?? new.md\nUU both.md\n';
    const entries = parseStatusOutput(status);
    expect(entries.map((e) => e.path)).toEqual(['staged.md', 'unstaged.md', 'new.md', 'both.md']);
    expect(entries[0]?.staged).toBe(true);
    expect(entries[1]?.unstaged).toBe(true);
    expect(entries[2]?.untracked).toBe(true);
    expect(entries[3]?.conflicted).toBe(true);
  });
});

describe('list parsers', () => {
  it('parses branch/list outputs as trimmed non-empty lines', () => {
    expect(parseBranchOutput('main\nfeature\n')).toEqual(['main', 'feature']);
    expect(parseListOutput('origin\n')).toEqual(['origin']);
    expect(parseListOutput('')).toEqual([]);
    expect(parseStashCount('stash@{0}: WIP on main\n')).toBe(1);
    expect(parseHeadBranch('HEAD')).toBeNull();
    expect(parseHeadBranch('main')).toBe('main');
    expect(parseHeadBranch('')).toBeNull();
  });
});

describe('buildRepoSnapshot', () => {
  it('assembles a snapshot from exactly the fixed inspection outputs', () => {
    const snapshot = buildRepoSnapshot({
      log: 'abc\x1fAda\x1fa@b.c\x1fFirst\x1e',
      status: '?? todo.md\n',
      branches: 'main\n',
      headBranch: 'main',
      headCommit: 'abc',
      stash: '',
      remotes: 'origin',
      tags: 'v1',
      files: 'README.md',
    });
    expect(snapshot.commits).toHaveLength(1);
    expect(snapshot.untrackedFiles).toEqual(['todo.md']);
    expect(snapshot.hasMergeConflict).toBe(false);
    expect(snapshot.tags).toEqual(['v1']);
    expect(snapshot.remotes).toEqual(['origin']);
  });

  it('reports detached HEAD when the branch probe says HEAD', () => {
    const snapshot = buildRepoSnapshot({
      log: '',
      status: '',
      branches: 'main\n',
      headBranch: 'HEAD',
      headCommit: 'abc',
      stash: '',
      remotes: '',
      tags: '',
      files: '',
    });
    expect(snapshot.headBranch).toBeNull();
    expect(snapshot.commits).toEqual([]);
    expect(snapshot.stashCount).toBe(0);
  });
});
