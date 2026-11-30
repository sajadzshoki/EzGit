/**
 * Execution contracts for the Git execution engine.
 *
 * These types define the boundary between the engine and everything that
 * talks to it (the API and, through WebSocket relay, the browser terminal).
 * The engine itself is UI-agnostic: it accepts argv arrays and emits byte
 * streams and exit codes. See docs/GIT-ENGINE.md for the execution model and
 * docs/SECURITY.md for the command policy.
 */

/**
 * A request to run one Git command in an execution session.
 *
 * Commands are passed as structured argv — never as shell strings. The
 * engine runs `git` directly (no shell interpolation), which is the primary
 * injection defense.
 */
export interface GitCommandRequest {
  /** Must be the literal `git`; other binaries are rejected by policy. */
  binary: 'git';
  /** Arguments without the leading `git`, e.g. `['commit', '-m', 'wip']`. */
  args: string[];
  /** Optional per-command timeout; clamped by session limits. */
  timeoutMs?: number;
}

/** Which standard stream a chunk of output came from. */
export type OutputStream = 'stdout' | 'stderr';

/** One chunk of process output, streamed over WebSocket in real time. */
export interface ExecutionOutputEvent {
  type: 'output';
  sessionId: string;
  stream: OutputStream;
  /** UTF-8 text chunk. Terminal escapes are preserved for xterm.js. */
  data: string;
}

/** Terminal process lifecycle events. */
export interface ExecutionExitEvent {
  type: 'exit';
  sessionId: string;
  commandId: string;
  exitCode: number;
  durationMs: number;
}

export interface ExecutionErrorEvent {
  type: 'error';
  sessionId: string;
  /** Stable error code from @ezgit/shared-types (e.g. COMMAND_NOT_ALLOWED). */
  code: string;
  message: string;
}

/** Every message the engine emits on its stream channel. */
export type ExecutionEvent = ExecutionOutputEvent | ExecutionExitEvent | ExecutionErrorEvent;

/** Final (non-streamed) result of a command. */
export interface ExecutionResult {
  commandId: string;
  exitCode: number;
  durationMs: number;
}

/** Resource limits applied to a session (docs/GIT-ENGINE.md §Limits). */
export interface SessionLimits {
  cpuLimit: number;
  memoryLimitMb: number;
  pidsLimit: number;
  diskLimitMb: number;
  idleTimeoutMs: number;
  maxSessionDurationMs: number;
  maxConcurrentCommands: number;
}

export type SessionStatus = 'provisioning' | 'ready' | 'busy' | 'stopped' | 'error';

/** Runtime state of one isolated execution session (one per active project). */
export interface SessionInfo {
  id: string;
  projectId: string;
  status: SessionStatus;
  limits: SessionLimits;
  createdAt: string;
  expiresAt: string;
}

export interface CreateSessionRequest {
  projectId: string;
  /** `owner/name` of the tutorial repository to clone into the sandbox. */
  repoFullName: string;
  /**
   * Short-lived credential for `git fetch/push`, brokered by the API.
   * The engine must never persist it (docs/SECURITY.md).
   */
  gitCredential: string;
  limits?: Partial<SessionLimits>;
}

/**
 * Reset semantics for a damaged practice project. Final behavior is an open
 * decision (docs/ROADMAP.md §Open decisions): options below are the candidate
 * strategies to choose from in Phase 3.
 */
export type ResetMode =
  /** Discard the container workspace and re-clone from GitHub. */
  | 'workspace'
  /** Force-reset the remote repository to its initial state (destructive). */
  | 'repository'
  /** Recreate the container only; keep remote state. */
  | 'container';

export interface ResetRequest {
  sessionId: string;
  mode: ResetMode;
}

/**
 * Command policy interface. The concrete allowlist/denylist implementation
 * lands in Phase 3; the contract exists now so the API and engine agree on
 * where authorization happens.
 */
export interface CommandPolicy {
  /** Returns whether an argv vector may run in the sandbox. */
  isAllowed(request: GitCommandRequest): boolean;
}

/** Public interface of the execution engine (implemented in apps/execution-worker). */
export interface GitExecutor {
  createSession(request: CreateSessionRequest): Promise<SessionInfo>;
  runCommand(sessionId: string, request: GitCommandRequest): Promise<ExecutionResult>;
  resetSession(request: ResetRequest): Promise<SessionInfo>;
  destroySession(sessionId: string): Promise<void>;
}
