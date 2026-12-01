/**
 * Terminal store — live sandbox session state (Phase 3: real execution).
 *
 * Execution goes through `ExecutionRepository`
 * (app/repositories/execution.repository.ts) — a WebSocket stream plus REST
 * for reset. The UI contract (lines, clearTick, execute, clear, resetProject)
 * is unchanged from Phase 1; the mock seam is replaced by the remote
 * repository (docs/GIT-ENGINE.md §5/§6).
 */

import { reactive, readonly } from 'vue';

import type { SessionEvent } from '@ezgit/git-core';

import type { ExecutionRepository, TerminalConnection } from '~/repositories/execution.repository';
import { RemoteExecutionRepository } from '~/repositories/execution.repository';
import { ApiClient } from '~/composables/useApi';
import type { MockRepoState } from '~/utils/mock-git-engine';
import { MockGitEngine } from '~/utils/mock-git-engine';
import type { TerminalLine } from '~/types';

export type TerminalConnectionStatus =
  'idle' | 'connecting' | 'connected' | 'reconnecting' | 'failed';

export interface TerminalState {
  lines: TerminalLine[];
  status: 'ready' | 'busy';
  connection: TerminalConnectionStatus;
  projectId: string | null;
  /** Bumped on `clear` so the screen component can reset its viewport. */
  clearTick: number;
  /** Bumped after a successful reset so file views can refresh. */
  resetTick: number;
}

export interface TerminalStore {
  state: ReturnType<typeof readonly<TerminalState>>;
  /** Connects (or reconnects) the terminal stream for a project. */
  connectFor(projectId: string): void;
  disconnect(): void;
  /** Executes one terminal input line ("git ..." or bare git args). */
  execute(input: string): void;
  clear(): void;
  /** Safe local reset (workspace mode) — remote history is untouched. */
  resetProject(): Promise<void>;
  /**
   * Visualization fixture for the learning tabs (Phase 4/5 feeds real sandbox
   * state here). Backed by the deterministic mock engine until then.
   */
  repoState(): MockRepoState;
  pushSystem(text: string): void;
}

const MAX_RETRIES = 5;
const BASE_RETRY_MS = 800;

export function createTerminalStore(
  repository: ExecutionRepository = new RemoteExecutionRepository(new ApiClient()),
): TerminalStore {
  const state = reactive<TerminalState>({
    lines: [],
    status: 'ready',
    connection: 'idle',
    projectId: null,
    clearTick: 0,
    resetTick: 0,
  });
  let id = 0;
  let connection: TerminalConnection | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retries = 0;
  let disposed = false;

  function push(kind: TerminalLine['kind'], text: string): void {
    for (const segment of text.split(/\r?\n/)) {
      state.lines.push({ id: (id += 1), kind, text: segment });
    }
    // Bound the in-memory log (the terminal viewport is the source of truth).
    if (state.lines.length > 2000) state.lines.splice(0, state.lines.length - 2000);
  }

  function handleEvent(event: SessionEvent): void {
    switch (event.type) {
      case 'output':
        push(event.stream === 'stderr' ? 'err' : 'out', event.data);
        return;
      case 'exit':
        if (event.exitCode !== 0) {
          push('err', `[exit ${event.exitCode} — ${event.durationMs}ms]`);
        }
        return;
      case 'error':
        push('err', `${event.code}: ${event.message}`);
        return;
      case 'ready':
        state.status = 'ready';
        return;
      case 'status':
        state.status = event.status === 'busy' ? 'busy' : 'ready';
        return;
      default:
        return;
    }
  }

  function scheduleReconnect(): void {
    if (disposed || state.projectId === null || retryTimer !== null) return;
    if (retries >= MAX_RETRIES) {
      state.connection = 'failed';
      push('system', 'Connection lost — reload the page to resume the session.');
      return;
    }
    state.connection = 'reconnecting';
    const delay = BASE_RETRY_MS * 2 ** retries;
    retries += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      open();
    }, delay);
  }

  function open(): void {
    const projectId = state.projectId;
    if (projectId === null || disposed) return;
    state.connection = 'connecting';
    connection?.close();
    connection = repository.openTerminal(projectId, {
      onOpen() {
        retries = 0;
        state.connection = 'connected';
      },
      onEvent: handleEvent,
      onClose() {
        connection = null;
        scheduleReconnect();
      },
    });
  }

  // Visualization fixture only — never reflects real execution state.
  const vizEngine = new MockGitEngine();

  push('system', 'Welcome to EZgit!');
  push('out', 'Type a Git command or check the documentation on the right.');

  return {
    state: readonly(state),

    connectFor(projectId) {
      if (state.projectId === projectId && state.connection === 'connected') return;
      disposed = false;
      state.projectId = projectId;
      retries = 0;
      if (retryTimer !== null) clearTimeout(retryTimer);
      open();
    },

    disconnect() {
      disposed = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      connection?.close();
      connection = null;
      state.connection = 'idle';
    },

    execute(input) {
      const trimmed = input.trim();
      if (trimmed === '') return;
      push('command', trimmed);

      if (trimmed === 'clear') {
        state.lines = [];
        state.clearTick += 1;
        connection?.sendClear();
        return;
      }

      const args = parseGitArgs(trimmed);
      if (args === null) {
        push('err', `only 'git' commands are supported — try: git status`);
        return;
      }
      if (state.connection !== 'connected' || connection === null) {
        push('err', 'not connected to a sandbox session — reconnecting…');
        open();
        return;
      }
      state.status = 'busy';
      connection.sendRun(args);
    },

    clear() {
      state.lines = [];
      state.clearTick += 1;
      connection?.sendClear();
    },

    async resetProject() {
      const projectId = state.projectId;
      if (projectId === null) return;
      try {
        // Safe local recovery: workspace restore, remote untouched
        // (docs/GIT-ENGINE.md §8.2 — the default strategy).
        await repository.reset(projectId, 'workspace', false);
        push('system', 'Project reset — the workspace was restored to a clean state.');
        state.resetTick += 1;
      } catch (error) {
        push('err', `reset failed: ${(error as Error).message}`);
      }
    },

    repoState: () => vizEngine.state,
    pushSystem: (text) => push('system', text),
  };
}

/**
 * Parses terminal input into a `git` argv. Accepts `git status`, bare `status`
 * (known subcommands only), and quoted arguments. Returns null for anything
 * else. This is UX convenience ONLY — the server re-validates every command
 * against the full policy (docs/SECURITY.md §3 — the client is untrusted).
 */
const BARE_SUBCOMMANDS = new Set([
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
]);

export function parseGitArgs(input: string): string[] | null {
  const tokens = input
    .match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)
    ?.map((token) => token.replace(/^["']|["']$/g, ''));
  if (tokens === undefined || tokens.length === 0) return null;
  if (tokens[0] === 'git') tokens.shift();
  if (tokens.length === 0) return null;
  if (!BARE_SUBCOMMANDS.has(tokens[0]!) && !input.trim().startsWith('git ')) return null;
  return tokens;
}

/** App-wide singleton (terminal session survives navigation — PRD §UI rules). */
let singleton: TerminalStore | null = null;

export function useTerminalStore(): TerminalStore {
  singleton ??= createTerminalStore();
  return singleton;
}
