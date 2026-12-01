/**
 * ExecutionService — session registry + ownership enforcement on every
 * operation (docs/ARCHITECTURE.md §4.2, docs/SECURITY.md §3).
 *
 * The registry maps projectId → worker sessionId. Ownership is validated via
 * the ownership-safe `findProjectForUser` join on create and via the registry
 * on every follow-up call; cross-user access yields not-found so session
 * existence never leaks.
 *
 * Credentials: decrypted just-in-time (TokenVault.open) and passed to the
 * worker for in-memory, per-process ephemeral injection only. The plaintext
 * is never stored here, logged, or persisted (docs/SECURITY.md §2).
 */
import type {
  ExecutionResult,
  FileNode,
  FilePreview,
  ResetMode,
  SessionEvent,
  SessionInfo,
} from '@ezgit/git-core';

import type { Database } from '../db/database.port.js';
import type { TokenVault } from '../github/token-vault.js';
import type { WorkerClient } from './worker.client.js';

/** DI token for ExecutionService (explicit tokens — no decorator metadata). */
export const EXECUTION_SERVICE = Symbol('EXECUTION_SERVICE');

/** Structural port for the execution surface (faked in gateway tests). */
export interface ExecutionPort {
  ensureSession(userId: string, projectId: string): Promise<SessionInfo>;
  runCommand(userId: string, projectId: string, args: string[]): Promise<ExecutionResult>;
  reset(
    userId: string,
    projectId: string,
    mode: ResetMode,
    confirmRemoteReset: boolean,
  ): Promise<SessionInfo>;
  listFiles(userId: string, projectId: string, path: string): Promise<FileNode[]>;
  readFile(userId: string, projectId: string, path: string): Promise<FilePreview>;
  openEvents(
    userId: string,
    projectId: string,
    onEvent: (event: SessionEvent) => void,
  ): Promise<() => void>;
  destroy(userId: string, projectId: string): Promise<void>;
}

export class ExecutionError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'ExecutionError';
    this.code = code;
    this.status = status;
  }
}

interface RegistryEntry {
  sessionId: string;
  userId: string;
  projectId: string;
}

const STATUS_BY_CODE: Record<string, number> = {
  COMMAND_NOT_ALLOWED: 403,
  VALIDATION_FAILED: 400,
  EXECUTION_SESSION_NOT_FOUND: 404,
  EXECUTION_SESSION_LIMIT: 429,
  EXECUTION_TIMEOUT: 504,
  CONFLICT: 409,
  GITHUB_PERMISSION_DENIED: 403,
  GITHUB_UPSTREAM_ERROR: 502,
};

export class ExecutionService implements ExecutionPort {
  readonly #database: Database;
  readonly #vault: TokenVault;
  readonly #worker: WorkerClient;
  readonly #registry = new Map<string, RegistryEntry>();

  constructor(database: Database, vault: TokenVault, worker: WorkerClient) {
    this.#database = database;
    this.#vault = vault;
    this.#worker = worker;
  }

  /** Creates or reuses the session for a project the user owns. */
  async ensureSession(userId: string, projectId: string): Promise<SessionInfo> {
    const existing = this.#registry.get(projectId);
    if (existing !== undefined) {
      if (existing.userId !== userId) {
        throw new ExecutionError('EXECUTION_SESSION_NOT_FOUND', 'Session not found', 404);
      }
      try {
        return await this.#worker.getSession(existing.sessionId, userId);
      } catch {
        this.#registry.delete(projectId); // stale — recreate below
      }
    }

    const project = await this.#database.findProjectForUser(userId, projectId);
    if (project === null || project.status === 'deleted') {
      throw new ExecutionError('EXECUTION_SESSION_NOT_FOUND', 'Project not found', 404);
    }

    const info = await this.#worker.createSession({
      userId,
      projectId,
      repoFullName: project.repoFullName,
      repoUrl: project.repoUrl,
      gitCredential: await this.#ephemeralCredential(userId),
    });
    this.#registry.set(projectId, { sessionId: info.id, userId, projectId });
    return info;
  }

  async runCommand(userId: string, projectId: string, args: string[]): Promise<ExecutionResult> {
    return this.#mapErrors(() =>
      this.#worker.runCommand(this.#requireEntry(userId, projectId).sessionId, userId, args),
    );
  }

  async reset(
    userId: string,
    projectId: string,
    mode: ResetMode,
    confirmRemoteReset: boolean,
  ): Promise<SessionInfo> {
    return this.#mapErrors(() =>
      this.#worker.reset(
        this.#requireEntry(userId, projectId).sessionId,
        userId,
        mode,
        confirmRemoteReset,
      ),
    );
  }

  async listFiles(userId: string, projectId: string, path: string): Promise<FileNode[]> {
    return this.#mapErrors(() =>
      this.#worker.listFiles(this.#requireEntry(userId, projectId).sessionId, userId, path),
    );
  }

  async readFile(userId: string, projectId: string, path: string): Promise<FilePreview> {
    return this.#mapErrors(() =>
      this.#worker.readFile(this.#requireEntry(userId, projectId).sessionId, userId, path),
    );
  }

  /** Opens the event stream for the session of a project the user owns. */
  async openEvents(
    userId: string,
    projectId: string,
    onEvent: (event: SessionEvent) => void,
  ): Promise<() => void> {
    await this.ensureSession(userId, projectId);
    return this.#worker.openEvents(
      this.#requireEntry(userId, projectId).sessionId,
      userId,
      onEvent,
    );
  }

  async destroy(userId: string, projectId: string): Promise<void> {
    const entry = this.#requireEntry(userId, projectId);
    this.#registry.delete(projectId);
    await this.#worker.destroy(entry.sessionId).catch(() => undefined);
  }

  #requireEntry(userId: string, projectId: string): RegistryEntry {
    const entry = this.#registry.get(projectId);
    if (entry === undefined || entry.userId !== userId) {
      throw new ExecutionError('EXECUTION_SESSION_NOT_FOUND', 'Session not found', 404);
    }
    return entry;
  }

  /** Just-in-time credential: decrypted, used for one session, never stored. */
  async #ephemeralCredential(userId: string): Promise<string | null> {
    const connection = await this.#database.getConnectionByUserId(userId);
    if (
      connection === null ||
      connection.status !== 'active' ||
      connection.encryptedAccessToken === null
    ) {
      return null;
    }
    return this.#vault.open(connection.encryptedAccessToken);
  }

  async #mapErrors<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof ExecutionError) throw error;
      const code = (error as { code?: string }).code ?? 'INTERNAL_ERROR';
      throw new ExecutionError(
        code,
        (error as Error).message ?? 'execution failed',
        STATUS_BY_CODE[code] ?? 400,
      );
    }
  }
}
