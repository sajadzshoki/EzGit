/**
 * Exercise validation — evaluates `ValidationCheck[]` against a REAL
 * `RepoStateSnapshot` (task §7). Pure and deterministic; the caller decides
 * where the snapshot came from (API-side via the execution engine).
 */

import type { ValidationCheck } from './content-types.js';
import type { RepoStateSnapshot } from './repo-state.js';

export interface CheckOutcome {
  type: ValidationCheck['type'];
  passed: boolean;
  /** Short machine-ish detail for debugging/UI (never user-facing copy). */
  detail: string;
}

export interface ValidationResult {
  passed: boolean;
  checks: CheckOutcome[];
}

export function evaluateCheck(check: ValidationCheck, state: RepoStateSnapshot): CheckOutcome {
  const outcome = (passed: boolean, detail: string): CheckOutcome => ({
    type: check.type,
    passed,
    detail,
  });

  switch (check.type) {
    case 'commit-exists': {
      if (check.message === undefined) {
        return outcome(state.commits.length > 0, `${state.commits.length} commits`);
      }
      const needle = check.message.toLowerCase();
      const found = state.commits.some((c) => c.subject.toLowerCase().includes(needle));
      return outcome(found, `message containing "${check.message}"`);
    }
    case 'commit-count-at-least':
      return outcome(
        state.commits.length >= check.count,
        `${state.commits.length} >= ${check.count}`,
      );
    case 'branch-exists':
      return outcome(state.branches.includes(check.name), `branch ${check.name}`);
    case 'branch-not-exists':
      return outcome(!state.branches.includes(check.name), `branch ${check.name} absent`);
    case 'head-on-branch':
      return outcome(state.headBranch === check.name, `HEAD on ${state.headBranch ?? 'detached'}`);
    case 'head-detached':
      return outcome(state.headBranch === null, `HEAD ${state.headBranch ?? 'detached'}`);
    case 'file-exists':
      return outcome(
        state.files.includes(check.path) || state.untrackedFiles.includes(check.path),
        `file ${check.path}`,
      );
    case 'file-contains':
      // Content checks need file read output — supported via `fileContents` map.
      return outcome(false, 'file-contains requires file content (use evaluateWithContents)');
    case 'file-staged':
      return outcome(
        state.status.some((e) => e.staged && (check.path === undefined || e.path === check.path)),
        check.path ?? 'any staged file',
      );
    case 'file-modified':
      return outcome(
        state.status.some(
          (e) => (e.unstaged || e.untracked) && (check.path === undefined || e.path === check.path),
        ),
        check.path ?? 'any modified file',
      );
    case 'working-tree-clean':
      return outcome(state.status.length === 0, `${state.status.length} pending entries`);
    case 'has-untracked':
      return outcome(state.untrackedFiles.length > 0, `${state.untrackedFiles.length} untracked`);
    case 'no-untracked':
      return outcome(state.untrackedFiles.length === 0, `${state.untrackedFiles.length} untracked`);
    case 'stash-count-at-least':
      return outcome(state.stashCount >= check.count, `${state.stashCount} >= ${check.count}`);
    case 'stash-empty':
      return outcome(state.stashCount === 0, `${state.stashCount} stashed`);
    case 'remote-exists':
      return outcome(state.remotes.includes(check.name), `remote ${check.name}`);
    case 'tag-exists':
      return outcome(state.tags.includes(check.name), `tag ${check.name}`);
    case 'has-merge-conflict':
      return outcome(state.hasMergeConflict, `${state.conflictFiles.length} conflict files`);
    default: {
      const exhaustive: never = check;
      return outcome(false, `unknown check ${JSON.stringify(exhaustive)}`);
    }
  }
}

/**
 * Full evaluation. `fileContents` maps workspace-relative paths to file text
 * (fetched through the engine's file API) and is required for
 * `file-contains` checks.
 */
export function validateExercise(
  checks: ValidationCheck[],
  state: RepoStateSnapshot,
  fileContents: Record<string, string> = {},
): ValidationResult {
  const outcomes = checks.map((check) => {
    if (check.type === 'file-contains') {
      const content = fileContents[check.path];
      const passed = typeof content === 'string' && content.includes(check.contains);
      return {
        type: check.type,
        passed,
        detail: `file ${check.path} contains "${check.contains}"`,
      } satisfies CheckOutcome;
    }
    return evaluateCheck(check, state);
  });
  return { passed: outcomes.every((o) => o.passed), checks: outcomes };
}

/** Which paths an exercise's checks read (used to prefetch file contents). */
export function requiredFiles(checks: ValidationCheck[]): string[] {
  return checks
    .filter(
      (check): check is Extract<ValidationCheck, { path: string }> =>
        check.type === 'file-contains' ||
        ((check.type === 'file-exists' ||
          check.type === 'file-staged' ||
          check.type === 'file-modified') &&
          typeof (check as { path?: string }).path === 'string'),
    )
    .map((check) => check.path);
}
