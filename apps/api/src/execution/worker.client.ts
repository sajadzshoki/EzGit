/**
 * WorkerClient — internal HTTP + WS client for the execution worker
 * (docs/ARCHITECTURE.md §4). The API never touches Docker; it brokers
 * session lifecycle, ownership-checked commands, and event streams.
 */
import { WebSocket } from 'ws';

import type {
  ExecutionResult,
  FileNode,
  FilePreview,
  ResetMode,
  SessionEvent,
  SessionInfo,
} from '@ezgit/git-core';

export interface CreateWorkerSessionInput {
  userId: string;
  projectId: string;
  repoFullName: string;
  repoUrl: string;
  gitCredential: string | null;
}

export interface WorkerClient {
  createSession(input: CreateWorkerSessionInput): Promise<SessionInfo>;
  getSession(sessionId: string, userId: string): Promise<SessionInfo>;
  runCommand(sessionId: string, userId: string, args: string[]): Promise<ExecutionResult>;
  reset(
    sessionId: string,
    userId: string,
    mode: ResetMode,
    confirmRemoteReset: boolean,
  ): Promise<SessionInfo>;
  listFiles(sessionId: string, userId: string, path: string): Promise<FileNode[]>;
  readFile(sessionId: string, userId: string, path: string): Promise<FilePreview>;
  destroy(sessionId: string): Promise<void>;
  /** Opens the event stream; returns a detach function. */
  openEvents(
    sessionId: string,
    userId: string,
    onEvent: (event: SessionEvent) => void,
  ): Promise<() => void>;
}

export const WORKER_CLIENT = Symbol('WORKER_CLIENT');

interface WorkerError {
  error?: { code?: string; message?: string };
}

export class HttpWorkerClient implements WorkerClient {
  readonly #baseUrl: string;
  readonly #wsUrl: string;
  readonly #token: string;

  constructor(baseUrl: string, token: string) {
    this.#baseUrl = baseUrl.replace(/\/+$/, '');
    this.#wsUrl = this.#baseUrl.replace(/^http/, 'ws');
    this.#token = token;
  }

  async createSession(input: CreateWorkerSessionInput): Promise<SessionInfo> {
    return this.#request('POST', '/internal/sessions', input);
  }

  async getSession(sessionId: string, userId: string): Promise<SessionInfo> {
    return this.#request(
      'GET',
      `/internal/sessions/${sessionId}?userId=${encodeURIComponent(userId)}`,
    );
  }

  async runCommand(sessionId: string, userId: string, args: string[]): Promise<ExecutionResult> {
    return this.#request('POST', `/internal/sessions/${sessionId}/commands`, { userId, args });
  }

  async reset(
    sessionId: string,
    userId: string,
    mode: ResetMode,
    confirmRemoteReset: boolean,
  ): Promise<SessionInfo> {
    return this.#request('POST', `/internal/sessions/${sessionId}/reset`, {
      userId,
      mode,
      confirmRemoteReset,
    });
  }

  async listFiles(sessionId: string, userId: string, path: string): Promise<FileNode[]> {
    const result = await this.#request<{ nodes: FileNode[] }>(
      'GET',
      `/internal/sessions/${sessionId}/files?userId=${encodeURIComponent(userId)}&path=${encodeURIComponent(path)}`,
    );
    return result.nodes;
  }

  async readFile(sessionId: string, userId: string, path: string): Promise<FilePreview> {
    return this.#request(
      'GET',
      `/internal/sessions/${sessionId}/file?userId=${encodeURIComponent(userId)}&path=${encodeURIComponent(path)}`,
    );
  }

  async destroy(sessionId: string): Promise<void> {
    await this.#request('DELETE', `/internal/sessions/${sessionId}`);
  }

  async openEvents(
    sessionId: string,
    userId: string,
    onEvent: (event: SessionEvent) => void,
  ): Promise<() => void> {
    const url = `${this.#wsUrl}/internal/sessions/${sessionId}?userId=${encodeURIComponent(userId)}&token=${encodeURIComponent(this.#token)}`;
    const socket = new WebSocket(url, {
      headers: { authorization: `Bearer ${this.#token}` },
    });
    socket.on('message', (data) => {
      try {
        onEvent(JSON.parse(data.toString()) as SessionEvent);
      } catch {
        // ignore malformed frames
      }
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('open', resolve);
      socket.once('error', reject);
    });
    return () => {
      socket.close();
    };
  }

  async #request<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${this.#baseUrl}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${this.#token}`,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      data?: T;
    } & WorkerError;
    if (!response.ok) {
      const error = new Error(payload.error?.message ?? `worker ${response.status}`);
      (error as Error & { code?: string }).code = payload.error?.code ?? 'INTERNAL_ERROR';
      throw error;
    }
    return payload.data as T;
  }
}
