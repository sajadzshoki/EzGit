import { ApiClient } from '~/composables/useApi';

/**
 * Execution repository — the session/command/files seam.
 *
 * Phase 1 shipped a local mock behind `TerminalExecutor`; Phase 3 swaps in
 * `RemoteExecutionRepository` (docs/GIT-ENGINE.md §5/§6): REST for session
 * lifecycle + Project Files, WebSocket for the terminal stream. UI contracts
 * are unchanged. Tests inject fakes via `createTerminalStore(repository)`.
 */

import type {
  ExecutionResult,
  FileNode,
  FilePreview,
  ResetMode,
  SessionEvent,
  SessionInfo,
} from '@ezgit/git-core';

/** One terminal stream: receives engine events, can send typed messages. */
export interface TerminalConnection {
  sendRun(args: string[]): void;
  sendClear(): void;
  close(): void;
}

export interface TerminalConnectionHandlers {
  onEvent(event: SessionEvent): void;
  onOpen(): void;
  onClose(reason: 'reconnectable' | 'failed'): void;
}

export interface ExecutionRepository {
  /** Opens the terminal stream for a project (creates the session server-side). */
  openTerminal(projectId: string, handlers: TerminalConnectionHandlers): TerminalConnection;
  reset(projectId: string, mode: ResetMode, confirmRemoteReset: boolean): Promise<SessionInfo>;
  listFiles(projectId: string, path: string): Promise<FileNode[]>;
  readFile(projectId: string, path: string): Promise<FilePreview>;
  runCommand(projectId: string, args: string[]): Promise<ExecutionResult>;
}

export class RemoteExecutionRepository implements ExecutionRepository {
  readonly #api: ApiClient;

  constructor(api: ApiClient = new ApiClient()) {
    this.#api = api;
  }

  openTerminal(projectId: string, handlers: TerminalConnectionHandlers): TerminalConnection {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws/terminal?projectId=${encodeURIComponent(projectId)}`;
    const socket = new WebSocket(url);
    let closed = false;

    socket.onopen = () => handlers.onOpen();
    socket.onmessage = (message) => {
      try {
        handlers.onEvent(JSON.parse(String(message.data)) as SessionEvent);
      } catch {
        // ignore malformed frames
      }
    };
    socket.onclose = () => {
      if (closed) return;
      handlers.onClose('reconnectable');
    };
    socket.onerror = () => {
      if (closed) return;
      handlers.onClose('failed');
    };

    return {
      sendRun: (args) => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'run', args }));
        }
      },
      sendClear: () => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'clear' }));
        }
      },
      close: () => {
        closed = true;
        socket.close();
      },
    };
  }

  async reset(
    projectId: string,
    mode: ResetMode,
    confirmRemoteReset: boolean,
  ): Promise<SessionInfo> {
    return this.#api.post<SessionInfo>(
      `/projects/${encodeURIComponent(projectId)}/execution/reset`,
      { mode, confirmRemoteReset },
    );
  }

  async listFiles(projectId: string, path: string): Promise<FileNode[]> {
    return this.#api.get<FileNode[]>(
      `/projects/${encodeURIComponent(projectId)}/execution/files?path=${encodeURIComponent(path)}`,
    );
  }

  async readFile(projectId: string, path: string): Promise<FilePreview> {
    return this.#api.get<FilePreview>(
      `/projects/${encodeURIComponent(projectId)}/execution/file?path=${encodeURIComponent(path)}`,
    );
  }

  async runCommand(projectId: string, args: string[]): Promise<ExecutionResult> {
    return this.#api.post<ExecutionResult>(`/projects/${encodeURIComponent(projectId)}/execution`, {
      args,
    });
  }
}
