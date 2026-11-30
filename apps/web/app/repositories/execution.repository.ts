/**
 * Terminal execution repository — the seam that Phase 3 replaces.
 *
 * Phase 1: `MockTerminalExecutor` wraps the pure `MockGitEngine` (no I/O,
 * no network, nothing real is executed anywhere).
 * Phase 3: a `RemoteTerminalExecutor` implements the same interface over the
 * WebSocket protocol (docs/GIT-ENGINE.md §Protocol) — the stores and UI do
 * not change.
 */

import type { EngineResult, MockRepoState } from '~/utils/mock-git-engine';
import { MockGitEngine } from '~/utils/mock-git-engine';

export interface TerminalExecutor {
  /** Runs one raw terminal input line and returns rendered output. */
  execute(input: string): EngineResult;
  /** Restores the sandbox to its initial state. */
  reset(): void;
  /** Current sandbox state (used by visualizations). */
  getState(): MockRepoState;
}

export class MockTerminalExecutor implements TerminalExecutor {
  private readonly engine = new MockGitEngine();

  execute(input: string): EngineResult {
    return this.engine.execute(input);
  }

  reset(): void {
    this.engine.reset();
  }

  getState(): MockRepoState {
    return this.engine.state;
  }
}

export function createDefaultExecutor(): TerminalExecutor {
  return new MockTerminalExecutor();
}
