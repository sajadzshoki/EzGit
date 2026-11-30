/**
 * Mock Git engine — the Phase 1 execution seam.
 *
 * Simulates a tiny local Git sandbox so the terminal UI, lesson flow, and
 * visualizations can be exercised WITHOUT executing anything. It is pure
 * TypeScript with no I/O: input string in, output lines + state out.
 *
 * Rules (Phase 1 restrictions):
 * - Never claims to have touched GitHub or any real repository.
 * - Network-ish commands (push/pull/fetch) report mock mode explicitly.
 *
 * Phase 3 replaces this with the real execution worker behind the
 * `TerminalExecutor` interface (app/repositories/execution.repository.ts).
 */

import type { ProjectFile } from '~/types';

export interface MockCommit {
  hash: string;
  message: string;
  /** How many files changed in this commit (for `git log --stat` style lines). */
  filesChanged: number;
}

export interface MockRepoState {
  branch: string;
  branches: string[];
  commits: MockCommit[];
  files: ProjectFile[];
  /** Commits created through the terminal (lesson progress correlates). */
  userCommitCount: number;
}

export interface EngineLine {
  kind: 'out' | 'err';
  text: string;
}

export interface EngineResult {
  lines: EngineLine[];
  /** True when the terminal screen should clear (`clear` command). */
  clear?: boolean;
}

const INITIAL_FILES: ProjectFile[] = [
  { name: 'README.md', status: 'clean' },
  { name: 'index.html', status: 'untracked' },
  { name: 'styles.css', status: 'untracked' },
];

const INITIAL_COMMIT: MockCommit = {
  hash: 'a1b2c3d',
  message: 'Initial commit',
  filesChanged: 1,
};

function initialState(): MockRepoState {
  return {
    branch: 'main',
    branches: ['main'],
    commits: [INITIAL_COMMIT],
    files: INITIAL_FILES.map((file) => ({ ...file })),
    userCommitCount: 0,
  };
}

/** Deterministic pseudo-hash for new commits (stable in tests). */
function nextHash(state: MockRepoState): string {
  const n = state.commits.length + 1;
  return (n * 7919 + 0xf00d).toString(16).slice(0, 7).padStart(7, '0');
}

export class MockGitEngine {
  state: MockRepoState = initialState();

  reset(): void {
    this.state = initialState();
  }

  execute(input: string): EngineResult {
    const trimmed = input.trim();
    if (trimmed === '') return { lines: [] };
    if (trimmed === 'clear') return { lines: [], clear: true };
    if (trimmed === 'help') return { lines: this.help() };

    const parts = trimmed.split(/\s+/);
    if (parts[0] !== 'git') {
      return {
        lines: [
          {
            kind: 'err',
            text: `command not supported in the mock terminal: ${parts[0]}`,
          },
          {
            kind: 'out',
            text: 'This learning terminal runs Git commands only. Type "help" for the list.',
          },
        ],
      };
    }

    const sub = parts[1] ?? '';
    const rest = parts.slice(2);
    switch (sub) {
      case 'status':
        return { lines: this.status() };
      case 'add':
        return { lines: this.add(rest) };
      case 'commit':
        return { lines: this.commit(trimmed) };
      case 'log':
        return { lines: this.log() };
      case 'diff':
        return { lines: this.diff() };
      case 'branch':
        return { lines: this.branch(rest) };
      case 'switch':
      case 'checkout':
        return { lines: this.switchBranch(rest) };
      case 'remote':
        return { lines: this.remote() };
      case 'init':
        return {
          lines: [
            { kind: 'out', text: 'Reinitialized existing mock Git repository in ~/tutorial/.git/' },
          ],
        };
      case 'config':
        return {
          lines: [
            { kind: 'out', text: 'user.name=Sajad (mock)' },
            { kind: 'out', text: 'user.email=sajad@ezgit.dev (mock)' },
            { kind: 'out', text: 'init.defaultbranch=main' },
          ],
        };
      case 'fetch':
      case 'pull':
      case 'push':
        return {
          lines: [
            {
              kind: 'err',
              text: `mock mode: "git ${sub}" is disabled — nothing was sent to GitHub.`,
            },
            {
              kind: 'out',
              text: 'Real remote sync arrives with the execution engine in Phase 3.',
            },
          ],
        };
      case 'merge':
        return {
          lines: [{ kind: 'out', text: 'Already up to date. (mock merge)' }],
        };
      case 'stash':
        return { lines: [{ kind: 'out', text: 'No local changes to save. (mock stash)' }] };
      case 'tag':
        return { lines: this.tag(rest) };
      case '--version':
        return { lines: [{ kind: 'out', text: 'git version 2.43.0 (ezgit mock terminal)' }] };
      case '':
        return {
          lines: [
            { kind: 'err', text: 'usage: git <command> [--version] [<args>]' },
            {
              kind: 'out',
              text: 'Type "help" to see the commands available in this mock terminal.',
            },
          ],
        };
      default:
        return {
          lines: [
            {
              kind: 'err',
              text: `git: '${sub}' is not a git command. See 'git --help'.`,
            },
          ],
        };
    }
  }

  private help(): EngineLine[] {
    return [
      { kind: 'out', text: 'EZgit mock terminal — simulated local Git sandbox.' },
      { kind: 'out', text: 'Supported: status, add, commit, log, diff, branch, switch,' },
      { kind: 'out', text: '           checkout, remote, init, config, merge, stash, tag.' },
      { kind: 'out', text: 'Also: help, clear. Network commands (push/pull/fetch) stay disabled.' },
    ];
  }

  private status(): EngineLine[] {
    const staged = this.state.files.filter((f) => f.status === 'staged');
    const untracked = this.state.files.filter((f) => f.status === 'untracked');
    const modified = this.state.files.filter((f) => f.status === 'modified');
    const lines: EngineLine[] = [{ kind: 'out', text: `On branch ${this.state.branch}` }];
    if (staged.length === 0 && untracked.length === 0 && modified.length === 0) {
      lines.push({ kind: 'out', text: 'nothing to commit, working tree clean' });
      return lines;
    }
    if (staged.length > 0) {
      lines.push({ kind: 'out', text: 'Changes to be committed:' });
      for (const f of staged) lines.push({ kind: 'out', text: `\tnew file:   ${f.name}` });
    }
    if (modified.length > 0) {
      lines.push({ kind: 'out', text: 'Changes not staged for commit:' });
      for (const f of modified) lines.push({ kind: 'out', text: `\tmodified:   ${f.name}` });
    }
    if (untracked.length > 0) {
      lines.push({ kind: 'out', text: 'Untracked files:' });
      for (const f of untracked) lines.push({ kind: 'out', text: `\t${f.name}` });
      lines.push({ kind: 'out', text: '' });
      lines.push({
        kind: 'out',
        text: 'nothing added to commit but untracked files present (use "git add" to track)',
      });
    }
    return lines;
  }

  private add(args: string[]): EngineLine[] {
    if (args.length === 0 || args[0] === '.') {
      for (const f of this.state.files) {
        if (f.status !== 'clean') f.status = 'staged';
      }
      return [{ kind: 'out', text: '[mock] staged all pending changes — try "git status"' }];
    }
    const target = args[0]!;
    const file = this.state.files.find((f) => f.name === target);
    if (!file) {
      return [{ kind: 'err', text: `fatal: pathspec '${target}' did not match any files` }];
    }
    file.status = 'staged';
    return [{ kind: 'out', text: `[mock] staged ${target} — try "git commit -m "your message"""` }];
  }

  private commit(raw: string): EngineLine[] {
    const messageMatch = raw.match(/-m\s+(?:"([^"]*)"|'([^']*)'|(\S+))/);
    const message = messageMatch?.[1] ?? messageMatch?.[2] ?? messageMatch?.[3];
    if (!message) {
      return [
        { kind: 'err', text: "error: switch `m' requires a value" },
        { kind: 'out', text: 'usage: git commit -m "<message>"' },
      ];
    }
    const staged = this.state.files.filter((f) => f.status === 'staged');
    if (staged.length === 0) {
      return [
        { kind: 'out', text: 'nothing added to commit (use "git add" and/or "git commit -a")' },
      ];
    }
    const hash = nextHash(this.state);
    this.state.commits.push({ hash, message, filesChanged: staged.length });
    for (const f of staged) f.status = 'clean';
    this.state.userCommitCount += 1;
    return [
      { kind: 'out', text: `[${this.state.branch} ${hash}] ${message}` },
      { kind: 'out', text: ` ${staged.length} file${staged.length === 1 ? '' : 's'} changed` },
    ];
  }

  private log(): EngineLine[] {
    const lines: EngineLine[] = [];
    this.state.commits
      .slice()
      .reverse()
      .forEach((commit, index) => {
        const head = index === 0 ? ` (HEAD -> ${this.state.branch})` : '';
        lines.push({ kind: 'out', text: `commit ${commit.hash}${head}` });
        lines.push({ kind: 'out', text: 'Author: Sajad <sajad@ezgit.dev>' });
        lines.push({ kind: 'out', text: 'Date:   Sun Nov 30 12:00:00 2026 +0000' });
        lines.push({ kind: 'out', text: '' });
        lines.push({ kind: 'out', text: `    ${commit.message}` });
        lines.push({ kind: 'out', text: '' });
      });
    return lines;
  }

  private diff(): EngineLine[] {
    const modified = this.state.files.filter((f) => f.status === 'modified');
    const unstaged = this.state.files.filter((f) => f.status === 'untracked');
    if (modified.length === 0 && unstaged.length === 0) {
      return [{ kind: 'out', text: '' }];
    }
    const lines: EngineLine[] = [];
    for (const f of modified) {
      lines.push({ kind: 'out', text: `diff --git a/${f.name} b/${f.name}` });
      lines.push({ kind: 'out', text: '@@ -1,3 +1,4 @@ (mock diff)' });
      lines.push({ kind: 'out', text: '+<added line in the mock sandbox>' });
    }
    for (const f of unstaged) {
      lines.push({
        kind: 'err',
        text: `warning: ${f.name} is untracked — "git diff" shows nothing for new files.`,
      });
    }
    return lines;
  }

  private branch(args: string[]): EngineLine[] {
    if (args.length === 0) {
      return this.state.branches.map((b) => ({
        kind: 'out' as const,
        text: b === this.state.branch ? `* ${b}` : `  ${b}`,
      }));
    }
    const name = args[0]!;
    if (this.state.branches.includes(name)) {
      return [{ kind: 'err', text: `fatal: a branch named '${name}' already exists.` }];
    }
    this.state.branches.push(name);
    return [{ kind: 'out', text: `[mock] created branch '${name}' — try "git switch ${name}"` }];
  }

  private switchBranch(args: string[]): EngineLine[] {
    const name = args[0];
    if (!name || name.startsWith('-')) {
      return [{ kind: 'err', text: 'fatal: missing branch name (mock)' }];
    }
    if (!this.state.branches.includes(name)) {
      return [{ kind: 'err', text: `fatal: invalid reference: ${name}` }];
    }
    this.state.branch = name;
    return [{ kind: 'out', text: `Switched to branch '${name}' (mock)` }];
  }

  private remote(): EngineLine[] {
    return [
      { kind: 'out', text: 'origin\thttps://github.com/ezgit-mock/tutorial-1 (fetch)' },
      { kind: 'out', text: 'origin\thttps://github.com/ezgit-mock/tutorial-1 (push)' },
    ];
  }

  private tag(args: string[]): EngineLine[] {
    if (args.length === 0) return [{ kind: 'out', text: '' }];
    return [{ kind: 'out', text: `[mock] created tag '${args[0]}'` }];
  }
}
