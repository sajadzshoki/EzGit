/**
 * Terminal store — session state + execution seam for the terminal panel.
 *
 * Execution always goes through `TerminalExecutor`
 * (app/repositories/execution.repository.ts). Phase 3 swaps the mock
 * implementation for the remote WebSocket executor; this store and the UI do
 * not change. Nothing real is executed in Phase 1.
 */

import { reactive, readonly } from 'vue';

import type { TerminalExecutor } from '~/repositories/execution.repository';
import { createDefaultExecutor } from '~/repositories/execution.repository';
import type { TerminalLine } from '~/types';

export interface TerminalState {
  lines: TerminalLine[];
  status: 'ready' | 'busy';
  /** Bumped on `clear` so the screen component can reset its viewport. */
  clearTick: number;
}

export interface TerminalStore {
  state: ReturnType<typeof readonly<TerminalState>>;
  /** Executes one raw input line (echo + output appended to the log). */
  execute(input: string): void;
  clear(): void;
  /** Resets the mock sandbox and announces it (confirmation lives in the UI). */
  resetProject(): void;
  /** Sandbox state for visualizations. */
  repoState(): ReturnType<TerminalExecutor['getState']>;
  pushSystem(text: string): void;
}

export function createTerminalStore(
  executor: TerminalExecutor = createDefaultExecutor(),
): TerminalStore {
  const state = reactive<TerminalState>({ lines: [], status: 'ready', clearTick: 0 });
  let id = 0;

  function push(kind: TerminalLine['kind'], text: string): void {
    state.lines.push({ id: (id += 1), kind, text });
  }

  // Welcome banner (mock mode is always explicit — Phase 1 restrictions).
  push('system', 'Welcome to EZgit!');
  push('out', 'Type a Git command or check the documentation on the right.');
  push('system', 'mock terminal — commands are simulated locally and never touch GitHub.');

  return {
    state: readonly(state),
    execute(input) {
      const trimmed = input.trim();
      if (trimmed === '') return;
      push('command', trimmed);
      const result = executor.execute(trimmed);
      if (result.clear === true) {
        state.lines = [];
        state.clearTick += 1;
        return;
      }
      for (const line of result.lines) {
        push(line.kind === 'err' ? 'err' : 'out', line.text);
      }
    },
    clear() {
      state.lines = [];
      state.clearTick += 1;
    },
    resetProject() {
      executor.reset();
      push('system', 'Project reset to its initial state (mock sandbox).');
    },
    repoState: () => executor.getState(),
    pushSystem: (text) => push('system', text),
  };
}

/** App-wide singleton (terminal session survives navigation — PRD §UI rules). */
let singleton: TerminalStore | null = null;

export function useTerminalStore(): TerminalStore {
  singleton ??= createTerminalStore();
  return singleton;
}
