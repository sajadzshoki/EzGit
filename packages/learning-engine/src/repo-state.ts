/**
 * Repository state parsing — pure functions that turn REAL git command output
 * (captured through the execution engine) into a structured snapshot.
 *
 * Rendering must NEVER invent state (task §8): visualizations consume
 * `RepoStateSnapshot` values built here and nothing else.
 */

/** One commit as produced by `git log --pretty=format:%H%x1f%an%x1f%ae%x1f%s%x1e`. */
export interface ParsedCommit {
  hash: string;
  authorName: string;
  authorEmail: string;
  subject: string;
}

/** One file entry from `git status --porcelain`. */
export interface ParsedStatusEntry {
  /** Two-letter XY status code, e.g. `M `, `A `, `??`. */
  code: string;
  path: string;
  staged: boolean;
  unstaged: boolean;
  untracked: boolean;
  conflicted: boolean;
}

/**
 * The full snapshot: assembled from inspection commands run through the
 * engine. Every field maps 1:1 to real output — nothing is inferred.
 */
export interface RepoStateSnapshot {
  commits: ParsedCommit[];
  branches: string[];
  /** Current branch, or null when HEAD is detached. */
  headBranch: string | null;
  headCommit: string;
  status: ParsedStatusEntry[];
  stashCount: number;
  remotes: string[];
  tags: string[];
  /** Tracked files (`git ls-files`). */
  files: string[];
  /** Untracked files (from porcelain `??`). */
  untrackedFiles: string[];
  /** Files with merge conflicts (porcelain `UU`/`AA`/`DD`…). */
  conflictFiles: string[];
  /** True while a merge with conflicts is unresolved. */
  hasMergeConflict: boolean;
}

/** The inspection commands the engine runs to build a snapshot (documented,
 *  fixed set — parsers below consume exactly these formats). */
export const INSPECTION_COMMANDS = {
  log: ['log', '--pretty=format:%H%x1f%an%x1f%ae%x1f%s%x1e', '-n', '50'],
  status: ['status', '--porcelain'],
  branches: ['branch', '--format=%(refname:short)'],
  headBranch: ['rev-parse', '--abbrev-ref', 'HEAD'],
  headCommit: ['rev-parse', 'HEAD'],
  stash: ['stash', 'list'],
  remotes: ['remote'],
  tags: ['tag', '--list'],
  files: ['ls-files'],
} as const;

export function parseLogOutput(output: string): ParsedCommit[] {
  return output
    .split('\x1e')
    .map((record) => record.replace(/^\n+/, ''))
    .filter((record) => record.trim().length > 0)
    .map((record) => {
      const [hash = '', authorName = '', authorEmail = '', subject = ''] = record.split('\x1f');
      return { hash, authorName, authorEmail, subject };
    })
    .filter((commit) => commit.hash.length > 0);
}

export function parseStatusOutput(output: string): ParsedStatusEntry[] {
  return output
    .split('\n')
    .filter((line) => line.trim().length >= 3)
    .map((line) => {
      const code = line.slice(0, 2);
      const path = line.slice(3).trim();
      const x = code[0] ?? ' ';
      const y = code[1] ?? ' ';
      return {
        code,
        path,
        untracked: code === '??',
        staged: x !== ' ' && x !== '?',
        unstaged: y !== ' ' && y !== '?',
        conflicted: ['UU', 'AA', 'DD', 'AU', 'UA', 'DU', 'UD'].includes(code),
      };
    });
}

export function parseBranchOutput(output: string): string[] {
  return output
    .split('\n')
    .map((line) => line.trim().replace(/^\* /, ''))
    .filter((name) => name.length > 0 && name !== '(HEAD detached at');
}

export function parseHeadBranch(output: string): string | null {
  const name = output.trim();
  return name === '' || name === 'HEAD' ? null : name;
}

export function parseStashCount(output: string): number {
  return output.split('\n').filter((line) => line.trim().length > 0).length;
}

export function parseListOutput(output: string): string[] {
  return output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Builds a snapshot from the raw outputs of `INSPECTION_COMMANDS`. */
export function buildRepoSnapshot(outputs: {
  log: string;
  status: string;
  branches: string;
  headBranch: string;
  headCommit: string;
  stash: string;
  remotes: string;
  tags: string;
  files: string;
}): RepoStateSnapshot {
  const status = parseStatusOutput(outputs.status);
  return {
    commits: parseLogOutput(outputs.log),
    branches: parseBranchOutput(outputs.branches),
    headBranch: parseHeadBranch(outputs.headBranch),
    headCommit: outputs.headCommit.trim(),
    status,
    stashCount: parseStashCount(outputs.stash),
    remotes: parseListOutput(outputs.remotes),
    tags: parseListOutput(outputs.tags),
    files: parseListOutput(outputs.files),
    untrackedFiles: status.filter((e) => e.untracked).map((e) => e.path),
    conflictFiles: status.filter((e) => e.conflicted).map((e) => e.path),
    hasMergeConflict: status.some((e) => e.conflicted),
  };
}
