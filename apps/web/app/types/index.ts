/**
 * Web view-model types. Cross-module contracts live in `@ezgit/shared-types`
 * and `@ezgit/learning-engine`; this module only defines frontend-local shapes.
 */

/** One rendered line in the terminal panel. */
export interface TerminalLine {
  id: number;
  /** `command` = echoed user input, `out`/`err` = engine output, `system` = UI notices. */
  kind: 'command' | 'out' | 'err' | 'system';
  text: string;
}

/** Project as presented in the sidebar and project modals (mock Phase 1). */
export interface ProjectViewModel {
  id: string;
  name: string;
  /** Monotonic per workspace — deletions never renumber (docs/DATABASE.md §4). */
  sequenceNo: number;
  repoFullName: string;
  repoUrl: string;
  visibility: 'public';
  status: 'active' | 'deleted' | 'error';
  createdAt: string;
  commitCount: number;
}

/** Mock file entry for the Project Files tab (preview only — not an editor). */
export interface ProjectFile {
  name: string;
  status: 'clean' | 'modified' | 'staged' | 'untracked';
}
