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
  /**
   * Must be the literal `git` at runtime; anything else is rejected by the
   * policy. Typed as `string` because requests arrive from untrusted JSON.
   */
  binary: string;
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
  /**
   * Captured output (server-side consumers: exercise validation and
   * visualizations). Capped by the worker; absent on streamed-only runs.
   */
  output?: {
    stdout: string;
    stderr: string;
  };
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

// ── Phase 3 additions: terminal wire protocol, files, session events ──────

/** Browser → API terminal messages (docs/GIT-ENGINE.md §5). */
export interface RunCommandMessage {
  type: 'run';
  /** argv without the `git` prefix, e.g. `['status']`. */
  args: string[];
  /** Client-side echo id (for matching typed commands with output). */
  clientCommandId?: string;
}

export interface TerminalInputMessage {
  type: 'input';
  data: string;
}

export interface TerminalResizeMessage {
  type: 'resize';
  cols: number;
  rows: number;
}

export interface TerminalClearMessage {
  type: 'clear';
}

export type TerminalClientMessage =
  RunCommandMessage | TerminalInputMessage | TerminalResizeMessage | TerminalClearMessage;

/** Session-level events streamed to the terminal. */
export interface ExecutionReadyEvent {
  type: 'ready';
  sessionId: string;
  /** Replayed buffered output on (re)connect follows this event. */
  replay: boolean;
}

export interface ExecutionStatusEvent {
  type: 'status';
  sessionId: string;
  status: SessionStatus;
}

export type SessionEvent =
  | ExecutionOutputEvent
  | ExecutionExitEvent
  | ExecutionErrorEvent
  | ExecutionReadyEvent
  | ExecutionStatusEvent;

/** One node of the sandbox workspace file tree (Project Files tab). */
export interface FileNode {
  name: string;
  /** Workspace-relative path. */
  path: string;
  type: 'file' | 'dir';
  size?: number;
}

export interface FileTree {
  /** Root listing; directories may include shallow `children`. */
  nodes: FileNode[];
}

export interface FilePreview {
  path: string;
  content: string;
  /** True when the file was cut at the size cap. */
  truncated: boolean;
}
