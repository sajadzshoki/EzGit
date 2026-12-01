/**
 * Git command policy (docs/GIT-ENGINE.md §6, docs/SECURITY.md §3).
 *
 * Server-side enforcement of what learners may run in a sandbox:
 * - argv vectors only (`git <subcommand> <args>`); no shell strings anywhere.
 * - Explicit subcommand allowlist — argv[0] must match exactly, so alias
 *   expansion and global `git -c` config injection are structurally impossible.
 * - Dangerous-flag denylists (global + per subcommand): external program
 *   injection, editors/interactivity, remote history rewrites.
 * - Operand validation: workspace path containment, option-injection via
 *   filenames, ref/refspec grammar, GitHub-only remote URLs.
 *
 * This is the single authority for learner commands; any frontend allowlist is
 * UX only. Everything here is a pure function so the matrix is unit-testable
 * without Docker or network.
 */

import type { CommandPolicy, GitCommandRequest } from './contracts.js';

/** Subcommands learners may run (Phase 3 scope). */
export const ALLOWED_SUBCOMMANDS = [
  'status',
  'init',
  'add',
  'commit',
  'log',
  'diff',
  'branch',
  'switch',
  'checkout',
  'merge',
  'remote',
  'fetch',
  'pull',
  'push',
  'stash',
] as const;

export type AllowedSubcommand = (typeof ALLOWED_SUBCOMMANDS)[number];

/**
 * Long flags rejected in ANY subcommand position (exact or `--flag=value`).
 * All of these are either global-only plumbing or external-program hooks.
 */
export const DENIED_FLAGS_ANYWHERE = [
  // Config/environment redirection (global-only anyway; defense in depth).
  '--config-env',
  '--exec-path',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--super-prefix',
  '--attr-source',
  '--separate-git-dir',
  // External program injection (fetch/pull/push plumbing).
  '--upload-pack',
  '--receive-pack',
  '--exec',
  // File-injected pathspecs.
  '--pathspec-from-file',
  '--pathspec-file-nul',
  // Git internals / protocol tricks.
  '--no-optional-locks',
  '--recurse-submodules',
  '--shallow-since',
  '--shallow-exclude',
  '--reference',
  '--reference-if-able',
  '--server-option',
  '--signed',
  '--gpg-sign',
  '--no-verify',
];

/** Flags rejected for specific subcommands (interactivity, remote destruction). */
const DENIED_BY_SUBCOMMAND: Record<string, string[]> = {
  add: ['-p', '--patch', '-i', '--interactive', '-e', '--edit'],
  stash: ['-p', '--patch', '-i', '--interactive', '-e', '--edit'],
  commit: ['-e', '--edit', '-S', '--no-edit=false'],
  merge: ['-e', '--edit'],
  branch: ['--edit-description', '--edit'],
  push: [
    '--force',
    '-f',
    '--force-with-lease',
    '--force-if-includes',
    '--mirror',
    '--delete',
    '-d',
    '--all',
    '--prune',
  ],
  log: [],
  diff: [],
};

/**
 * Options whose NEXT argv element is a value (not an operand) — per
 * subcommand. Optional-value options (`-u`, `--rebase`) are NOT listed: their
 * value must use the `--opt=value` form, so a standalone flag never swallows
 * the next operand.
 */
const VALUE_OPTIONS: Record<string, string[]> = {
  status: [],
  init: ['-b', '--initial-branch'],
  add: [],
  commit: [
    '-m',
    '--message',
    '--author',
    '--date',
    '--fixup',
    '--squash',
    '--reedit-message',
    '--cleanup',
    '--trailer',
  ],
  log: [
    '-n',
    '--max-count',
    '--skip',
    '--since',
    '--until',
    '--author',
    '--committer',
    '--grep',
    '--format',
    '--pretty',
    '--date',
    '--diff-filter',
    '-L',
  ],
  diff: [
    '--diff-filter',
    '--since',
    '--until',
    '--author',
    '--format',
    '--pretty',
    '--date',
    '-L',
    '-U',
    '--unified',
    '--inter-hunk-context',
  ],
  branch: [
    '-m',
    '--move',
    '-M',
    '--set-upstream-to',
    '-u',
    '--contains',
    '--no-contains',
    '--merged',
    '--no-merged',
    '--points-at',
    '--sort',
  ],
  switch: ['-c', '--create', '-C', '--force-create', '--orphan'],
  checkout: ['-b', '-B', '--orphan'],
  merge: ['-m', '-s', '--strategy', '-X', '--strategy-option'],
  remote: [],
  fetch: ['--depth', '--deepen', '-j', '--jobs', '--refmap'],
  pull: ['--depth', '-s', '--strategy'],
  push: ['-o', '--push-option', '--repo'],
  stash: ['-m', '--message'],
};

/** `git remote` subcommand allowlist (arg1). */
const REMOTE_SUBCOMMANDS = new Set([
  'add',
  'remove',
  'rm',
  'rename',
  'set-url',
  'show',
  '-v',
  '--verbose',
  'prune',
]);

/** Branch/tag/ref grammar (injection-safe; no spaces/metacharacters). */
const REF_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,254}$/;
const REFSPEC_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,100}(:[A-Za-z0-9][A-Za-z0-9._/-]{0,100})?$/;

export interface PolicyVerdict {
  ok: boolean;
  code?: 'COMMAND_NOT_ALLOWED' | 'INVALID_INPUT';
  message?: string;
}

export interface PolicyOptions {
  /** Hostnames allowed for `git remote add` URLs (default: github.com). */
  allowedRemoteHosts?: string[];
  /** Max argv elements including the subcommand. */
  maxArgs?: number;
}

const SAFE_DEFAULT_OPTIONS: Required<PolicyOptions> = {
  allowedRemoteHosts: ['github.com', 'www.github.com', 'api.github.com'],
  maxArgs: 24,
};

const OK: PolicyVerdict = { ok: true };

export function validateCommand(
  request: GitCommandRequest,
  options: PolicyOptions = {},
): PolicyVerdict {
  const opts = { ...SAFE_DEFAULT_OPTIONS, ...options };
  const args = request.args;

  // ── Structural checks ────────────────────────────────────────────────
  if (request.binary !== 'git') {
    return deny('Only the git binary may be executed');
  }
  if (!Array.isArray(args) || args.length < 1 || args.length > opts.maxArgs) {
    return deny('Invalid argument vector length');
  }
  for (const arg of args) {
    if (typeof arg !== 'string' || arg.length === 0 || arg.length > 512) {
      return deny('Invalid argument');
    }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000a-\u001f\u007f]/.test(arg)) {
      return deny('Control characters are not allowed in arguments');
    }
  }

  const subcommand = args[0]!;
  if (!(ALLOWED_SUBCOMMANDS as readonly string[]).includes(subcommand)) {
    return deny(`Command not allowed: git ${printable(subcommand)}`);
  }

  // ── Flag scan (skipping values of value-taking options) ──────────────
  const valueOptions = new Set(VALUE_OPTIONS[subcommand] ?? []);
  const deniedHere = DENIED_BY_SUBCOMMAND[subcommand] ?? [];
  let afterDoubleDash = false;
  const operands: string[] = [];

  for (let i = 1; i < args.length; i += 1) {
    const arg = args[i]!;

    if (afterDoubleDash) {
      operands.push(arg);
      continue;
    }
    if (arg === '--') {
      afterDoubleDash = true;
      continue;
    }

    if (arg.startsWith('-') && arg !== '-') {
      if (isDeniedFlag(arg, DENIED_FLAGS_ANYWHERE) || isDeniedFlag(arg, deniedHere)) {
        return deny(`Flag not allowed: ${printable(arg)}`);
      }

      if (arg.startsWith('--')) {
        // Long option: `--opt` or `--opt=value`.
        const name = arg.includes('=') ? arg.slice(0, arg.indexOf('=')) : arg;
        if (valueOptions.has(name) && !arg.includes('=')) {
          i += 1;
          if (i >= args.length) return deny(`Missing value for ${printable(name)}`);
        }
        continue;
      }

      // Short cluster like `-am`. A value-taking letter must be last and then
      // consumes the next argv element (`git commit -am "msg"`).
      const letters = arg.slice(1);
      const valueLetters = [...letters].filter((letter) => valueOptions.has(`-${letter}`));
      if (valueLetters.length > 0) {
        const lastLetter = letters[letters.length - 1]!;
        if (!valueOptions.has(`-${lastLetter}`)) {
          return deny(`Value-taking flag must be last in ${printable(arg)}`);
        }
        if (
          letters.length > 1 &&
          [...letters].slice(0, -1).some((l) => valueOptions.has(`-${l}`))
        ) {
          return deny(`Combined value flags are not allowed: ${printable(arg)}`);
        }
        i += 1;
        if (i >= args.length) return deny(`Missing value for -${lastLetter}`);
      }
      continue;
    }

    operands.push(arg);
    if (operands.length > 8) return deny('Too many operands');
  }

  return validateOperands(subcommand as AllowedSubcommand, operands, opts);
}

function validateOperands(
  subcommand: AllowedSubcommand,
  operands: string[],
  opts: Required<PolicyOptions>,
): PolicyVerdict {
  switch (subcommand) {
    case 'init':
      return operands.every(isSafeRelativePath) ? OK : deny('Path escapes the workspace');

    case 'add':
    case 'commit':
      return operands.every(isSafeRelativePath) ? OK : deny('Unsafe path');

    case 'diff':
    case 'log':
    case 'stash':
      return operands.every((op) => isSafeRelativePath(op) || isSafeRevision(op))
        ? OK
        : deny('Unsafe path or revision');

    case 'checkout':
    case 'switch':
      return operands.every((op) => isSafeRelativePath(op) || isSafeRevision(op))
        ? OK
        : deny('Unsafe path or revision');

    case 'branch':
      return operands.every(isSafeRef) ? OK : deny('Unsafe branch name');

    case 'merge':
      // Single revision only — ranges are meaningless (and suspicious) here.
      return operands.every((op) => isSafeRevision(op) && !op.includes('..'))
        ? OK
        : deny('Unsafe merge target');

    case 'fetch':
    case 'pull':
    case 'push':
      for (const op of operands) {
        if (op.startsWith('+')) return deny('Force refspecs are not allowed');
        if (!REFSPEC_PATTERN.test(op)) return deny('Unsafe refspec or remote name');
      }
      return OK;

    case 'remote':
      return validateRemoteOperands(operands, opts);

    case 'status':
      return OK;

    /* c8 ignore next 2 */
    default:
      return deny('Command not allowed');
  }
}

function validateRemoteOperands(operands: string[], opts: Required<PolicyOptions>): PolicyVerdict {
  const [first, ...rest] = operands;
  if (first === undefined) return OK; // `git remote -v`
  if (!REMOTE_SUBCOMMANDS.has(first)) return deny('Unknown git remote subcommand');
  if (first === 'add') {
    const [name, url] = rest;
    if (name === undefined || url === undefined) {
      return deny('git remote add needs a name and a URL');
    }
    if (!isSafeRef(name)) return deny('Unsafe remote name');
    return isAllowedRemoteUrl(url, opts.allowedRemoteHosts)
      ? OK
      : deny('Only GitHub remote URLs are allowed');
  }
  if (first === 'set-url') {
    const [name, url, ...extra] = rest;
    if (name === undefined || url === undefined || extra.length > 0) {
      return deny('git remote set-url needs exactly a name and a URL');
    }
    if (!isSafeRef(name)) return deny('Unsafe remote name');
    return isAllowedRemoteUrl(url, opts.allowedRemoteHosts)
      ? OK
      : deny('Only GitHub remote URLs are allowed');
  }
  // remove / rename / prune / show
  return rest.every((op) => isSafeRef(op) || op === '--verbose' || op === '-v')
    ? OK
    : deny('Unsafe remote name');
}

/** https://host/... or git@host:... limited to allowed hosts; no embedded creds. */
export function isAllowedRemoteUrl(url: string, allowedHosts: string[]): boolean {
  if (url.startsWith('https://') || url.startsWith('http://')) {
    try {
      const parsed = new URL(url);
      return allowedHosts.includes(parsed.hostname.toLowerCase()) && parsed.username === '';
    } catch {
      return false;
    }
  }
  const sshMatch = /^git@([A-Za-z0-9.-]+):/.exec(url);
  if (sshMatch !== null) {
    return allowedHosts.includes(sshMatch[1]!.toLowerCase());
  }
  return false;
}

/** Relative path contained in the workspace: no absolute paths, no `..`, no .git. */
export function isSafeRelativePath(candidate: string): boolean {
  if (candidate.startsWith('-')) return false; // option injection via filenames
  if (candidate.startsWith('/') || candidate.startsWith('\\')) return false;
  if (/^[A-Za-z]:[\\/]/.test(candidate)) return false;
  if (candidate.includes('\\')) return false;
  if (candidate.split('/').some((segment) => segment.includes('..'))) return false;
  if (candidate === '.git' || candidate.startsWith('.git/') || candidate.includes('/.git/')) {
    return false;
  }
  return candidate.length > 0;
}

/** Branch/tag/ref names (loose but injection-safe). */
export function isSafeRef(candidate: string): boolean {
  return (
    REF_PATTERN.test(candidate) &&
    !candidate.includes('..') &&
    !candidate.endsWith('.lock') &&
    !candidate.split('/').includes('.git')
  );
}

/** Revision operands: `main`, `HEAD~2`, `feature^`, `a..b`, `a...b`. */
const REV_SINGLE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/~^{}@:-]{0,254}$/;

export function isSafeRevision(candidate: string): boolean {
  if (candidate.includes('..')) {
    return candidate
      .split(/\.\.\.?/)
      .every((part) => part.length > 0 && isSafeRevision(part) && !part.includes('..'));
  }
  return (
    REV_SINGLE_PATTERN.test(candidate) &&
    !candidate.endsWith('.lock') &&
    !candidate.split('/').includes('.git')
  );
}

function isDeniedFlag(arg: string, denied: readonly string[]): boolean {
  return denied.some((flag) => arg === flag || arg.startsWith(`${flag}=`));
}

function deny(message: string): PolicyVerdict {
  return { ok: false, code: 'COMMAND_NOT_ALLOWED', message };
}

/** Printable, log-safe rendering of user input (no control chars). */
function printable(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]/g, '?').slice(0, 80);
}

/** Concrete policy used by the worker (Phase 3). */
export class GitCommandPolicy implements CommandPolicy {
  readonly #options: PolicyOptions;

  constructor(options: PolicyOptions = {}) {
    this.#options = options;
  }

  isAllowed(request: GitCommandRequest): boolean {
    return validateCommand(request, this.#options).ok;
  }

  check(request: GitCommandRequest): PolicyVerdict {
    return validateCommand(request, this.#options);
  }
}
