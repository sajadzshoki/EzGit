/**
 * SessionManager — one session per (user, project) with an isolated sandbox
 * (docs/GIT-ENGINE.md §3, §4, §10).
 *
 * Enforces: command policy (git-core), per-command timeouts, idle + max
 * duration expiry, concurrent-session quotas, output ring buffers for
 * reconnect replay, reset semantics (§8.2), and full cleanup on destroy —
 * abandoned containers are reaped by the expiry timers and on shutdown.
 *
 * Credentials live in memory only, are injected ephemerally per git process,
 * redacted from output, and wiped with the session (docs/SECURITY.md §2).
 */
import { randomUUID } from 'node:crypto';

import {
  type ExecutionResult,
  type FileNode,
  type FilePreview,
  type GitCommandRequest,
  type ResetMode,
  type SessionEvent,
  type SessionInfo,
  type SessionLimits,
  type SessionStatus,
  validateCommand,
} from '@ezgit/git-core';

import type { Sandbox, SandboxFactory } from './sandbox.port.js';

export interface CreateSessionInput {
  userId: string;
  projectId: string;
  repoFullName: string;
  repoUrl: string;
  /** Ephemeral GitHub credential (may be empty for public read-only work). */
  gitCredential: string | null;
  limits?: Partial<SessionLimits>;
}

export interface SessionQuotas {
  maxSessionsPerUser: number;
  maxSessionsTotal: number;
  maxConcurrentSessions: number;
}

export const DEFAULT_LIMITS: SessionLimits = {
  cpuLimit: 0.5,
  memoryLimitMb: 512,
  pidsLimit: 64,
  diskLimitMb: 1024,
  idleTimeoutMs: 15 * 60_000,
  maxSessionDurationMs: 90 * 60_000,
  maxConcurrentCommands: 2,
};

const COMMAND_TIMEOUT_MS = 60_000;
const RING_BUFFER_BYTES = 64 * 1024;
const OUTPUT_CAPTURE_BYTES = 256 * 1024;
const NETWORK_SUBCOMMANDS = new Set(['fetch', 'pull', 'push']);

export class SessionPolicyError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'SessionPolicyError';
    this.code = code;
  }
}

interface ManagedSession {
  info: SessionInfo;
  userId: string;
  sandbox: Sandbox;
  repoUrl: string;
  credential: string | null;
  ring: RingBuffer;
  listeners: Set<(event: SessionEvent) => void>;
  runningCommands: number;
  lastActivity: number;
  idleTimer: NodeJS.Timeout | null;
  expiryTimer: NodeJS.Timeout | null;
}

class RingBuffer {
  #chunks: string[] = [];
  #bytes = 0;

  push(text: string): void {
    this.#chunks.push(text);
    this.#bytes += text.length;
    while (this.#bytes > RING_BUFFER_BYTES && this.#chunks.length > 1) {
      const dropped = this.#chunks.shift();
      this.#bytes -= dropped?.length ?? 0;
    }
    if (this.#bytes > RING_BUFFER_BYTES && this.#chunks.length === 1) {
      const only = this.#chunks[0]!;
      this.#chunks[0] = only.slice(only.length - RING_BUFFER_BYTES);
      this.#bytes = RING_BUFFER_BYTES;
    }
  }

  contents(): string {
    return this.#chunks.join('');
  }
}

export class SessionManager {
  readonly #factory: SandboxFactory;
  readonly #quotas: SessionQuotas;
  readonly #sessions = new Map<string, ManagedSession>();
  readonly #byUserProject = new Map<string, string>();

  constructor(factory: SandboxFactory, quotas: Partial<SessionQuotas> = {}) {
    this.#factory = factory;
    this.#quotas = {
      maxSessionsPerUser: quotas.maxSessionsPerUser ?? 3,
      maxSessionsTotal: quotas.maxSessionsTotal ?? 20,
      maxConcurrentSessions: quotas.maxConcurrentSessions ?? 20,
    };
  }

  /** Reuses the live session for (user, project) or provisions a new one. */
  async createSession(input: CreateSessionInput): Promise<SessionInfo> {
    const key = `${input.userId}:${input.projectId}`;
    const existingId = this.#byUserProject.get(key);
    if (existingId !== undefined) {
      const existing = this.#sessions.get(existingId);
      if (existing !== undefined && existing.info.status !== 'stopped') {
        return existing.info;
      }
    }

    // ── Quotas ─────────────────────────────────────────────────────────
    const userSessions = [...this.#sessions.values()].filter(
      (s) => s.userId === input.userId && s.info.status !== 'stopped',
    ).length;
    if (userSessions >= this.#quotas.maxSessionsPerUser) {
      throw new SessionPolicyError('EXECUTION_SESSION_LIMIT', 'Per-user session quota reached');
    }
    const active = [...this.#sessions.values()].filter((s) => s.info.status !== 'stopped').length;
    if (active >= this.#quotas.maxSessionsTotal || active >= this.#quotas.maxConcurrentSessions) {
      throw new SessionPolicyError('EXECUTION_SESSION_LIMIT', 'Session capacity reached');
    }

    const limits: SessionLimits = { ...DEFAULT_LIMITS, ...(input.limits ?? {}) };
    const id = randomUUID();
    const sandbox = this.#factory.create({ id });
    const session: ManagedSession = {
      info: {
        id,
        projectId: input.projectId,
        status: 'provisioning',
        limits,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + limits.maxSessionDurationMs).toISOString(),
      },
      userId: input.userId,
      sandbox,
      repoUrl: input.repoUrl,
      credential: input.gitCredential,
      ring: new RingBuffer(),
      listeners: new Set(),
      runningCommands: 0,
      lastActivity: Date.now(),
      idleTimer: null,
      expiryTimer: null,
    };
    this.#sessions.set(id, session);
    this.#byUserProject.set(key, id);

    try {
      await sandbox.provision({
        repoUrl: input.repoUrl,
        credential: input.gitCredential,
      });
      session.info.status = 'ready';
      this.#armTimers(session);
      this.#emit(session, { type: 'status', sessionId: id, status: 'ready' });
    } catch (error) {
      session.info.status = 'error';
      this.#emit(session, {
        type: 'error',
        sessionId: id,
        code: 'GITHUB_UPSTREAM_ERROR',
        message: `Provisioning failed: ${(error as Error).message}`,
      });
      await this.destroySession(id).catch(() => undefined);
      throw new SessionPolicyError('GITHUB_UPSTREAM_ERROR', 'Sandbox provisioning failed');
    }
    return session.info;
  }

  /** Registers an event listener (WS attach) and replays buffered output. */
  attach(sessionId: string, userId: string, listener: (event: SessionEvent) => void): () => void {
    const session = this.#requireOwned(sessionId, userId);
    session.listeners.add(listener);
    listener({ type: 'ready', sessionId, replay: true });
    const buffered = session.ring.contents();
    if (buffered.length > 0) {
      listener({ type: 'output', sessionId, stream: 'stdout', data: buffered });
    }
    listener({ type: 'status', sessionId, status: session.info.status });
    return () => {
      session.listeners.delete(listener);
    };
  }

  listSessions(userId: string): SessionInfo[] {
    return [...this.#sessions.values()]
      .filter((s) => s.userId === userId && s.info.status !== 'stopped')
      .map((s) => s.info);
  }

  getSession(sessionId: string, userId: string): SessionInfo {
    return this.#requireOwned(sessionId, userId).info;
  }

  /** Runs one policy-checked `git` command; streams output to listeners. */
  async runCommand(
    sessionId: string,
    userId: string,
    request: GitCommandRequest,
  ): Promise<ExecutionResult> {
    const session = this.#requireOwned(sessionId, userId);
    if (session.info.status !== 'ready') {
      throw new SessionPolicyError('CONFLICT', `Session is ${session.info.status}`);
    }

    // Policy is enforced HERE (server-side), never trusted from the client.
    const verdict = validateCommand(request);
    const commandId = randomUUID();
    if (!verdict.ok) {
      const event: SessionEvent = {
        type: 'error',
        sessionId,
        code: verdict.code ?? 'COMMAND_NOT_ALLOWED',
        message: verdict.message ?? 'Command not allowed',
      };
      this.#emit(session, event);
      throw new SessionPolicyError(
        verdict.code ?? 'COMMAND_NOT_ALLOWED',
        verdict.message ?? 'denied',
      );
    }
    if (session.runningCommands >= session.info.limits.maxConcurrentCommands) {
      throw new SessionPolicyError('EXECUTION_SESSION_LIMIT', 'Too many concurrent commands');
    }

    session.runningCommands += 1;
    session.info.status = 'busy';
    this.#emit(session, { type: 'status', sessionId, status: 'busy' });
    const started = Date.now();

    try {
      const needsCredential = NETWORK_SUBCOMMANDS.has(request.args[0] ?? '');
      // Output capture for server-side consumers (validation, visualizations).
      let capturedStdout = '';
      let capturedStderr = '';
      const result = await session.sandbox.execGit(request.args, {
        timeoutMs: Math.min(request.timeoutMs ?? COMMAND_TIMEOUT_MS, COMMAND_TIMEOUT_MS),
        credential: needsCredential ? session.credential : null,
        onOutput: (stream, data) => {
          session.ring.push(data);
          if (stream === 'stdout' && capturedStdout.length < OUTPUT_CAPTURE_BYTES) {
            capturedStdout += data;
          } else if (stream === 'stderr' && capturedStderr.length < OUTPUT_CAPTURE_BYTES) {
            capturedStderr += data;
          }
          this.#emit(session, { type: 'output', sessionId, stream, data });
        },
      });
      const exit: ExecutionResult = {
        commandId,
        exitCode: result.exitCode,
        durationMs: result.durationMs || Date.now() - started,
        output: {
          stdout: capturedStdout.slice(0, OUTPUT_CAPTURE_BYTES),
          stderr: capturedStderr.slice(0, OUTPUT_CAPTURE_BYTES),
        },
      };
      this.#emit(session, {
        type: 'exit',
        sessionId,
        commandId,
        exitCode: exit.exitCode,
        durationMs: exit.durationMs,
      });
      return exit;
    } catch (error) {
      this.#emit(session, {
        type: 'error',
        sessionId,
        code: 'EXECUTION_TIMEOUT',
        message: (error as Error).message,
      });
      throw new SessionPolicyError('EXECUTION_TIMEOUT', 'Command failed');
    } finally {
      session.runningCommands -= 1;
      session.lastActivity = Date.now();
      if (this.#sessions.get(sessionId) !== undefined) {
        session.info.status = 'ready';
        this.#emit(session, { type: 'status', sessionId, status: 'ready' });
      }
    }
  }

  /** Reset per docs/GIT-ENGINE.md §8.2. `repository` needs explicit confirm. */
  async resetSession(
    sessionId: string,
    userId: string,
    mode: ResetMode,
    confirmRemoteReset = false,
  ): Promise<SessionInfo> {
    const session = this.#requireOwned(sessionId, userId);
    if (session.info.status === 'busy' || session.runningCommands > 0) {
      throw new SessionPolicyError('CONFLICT', 'Session is busy');
    }

    if (mode === 'repository') {
      if (!confirmRemoteReset) {
        throw new SessionPolicyError(
          'VALIDATION_FAILED',
          'Remote reset requires explicit confirmation',
        );
      }
      // Worker-owned destructive action (NOT a learner command): force-push
      // the pristine state. Requires the credential to have push rights.
      const push = await session.sandbox.execGit(['push', '--force', 'origin', 'HEAD'], {
        timeoutMs: 60_000,
        credential: session.credential,
      });
      if (push.exitCode !== 0) {
        throw new SessionPolicyError('GITHUB_PERMISSION_DENIED', 'Remote reset failed');
      }
      await session.sandbox.resetWorkspace();
    } else if (mode === 'container') {
      await session.sandbox.destroy();
      session.sandbox = this.#factory.create({ id: sessionId });
      await session.sandbox.provision({
        repoUrl: session.repoUrl,
        credential: session.credential,
      });
    } else {
      await session.sandbox.resetWorkspace();
    }

    session.ring.push('\r\n[ezgit] project reset — workspace restored to a clean state\r\n');
    session.lastActivity = Date.now();
    return session.info;
  }

  async listFiles(sessionId: string, userId: string, subPath: string): Promise<FileNode[]> {
    const session = this.#requireOwned(sessionId, userId);
    return session.sandbox.listFiles(subPath);
  }

  /**
   * Secret-pattern blocklist for file previews (docs/ARCHITECTURE.md §4.2
   * "secrets blocked"; SECURITY.md §8): private keys, env files and
   * credential stores are never returned, even if a learner commits one.
   */
  static isBlockedPreviewPath(relPath: string): boolean {
    const name = relPath.split('/').pop() ?? relPath;
    const lowered = name.toLowerCase();
    if (lowered === '.env' || lowered.startsWith('.env.')) return true;
    if (/\.(pem|key|p12|pfx|jks|keystore)$/.test(lowered)) return true;
    if (/^id_(rsa|dsa|ecdsa|ed25519)/.test(lowered)) return true;
    if (lowered === 'credentials' || lowered === '.npmrc' || lowered === '.netrc') return true;
    if (lowered === 'authorized_keys' || lowered === 'known_hosts') return true;
    return false;
  }

  async readFile(
    sessionId: string,
    userId: string,
    relPath: string,
    maxBytes: number,
  ): Promise<FilePreview> {
    const session = this.#requireOwned(sessionId, userId);
    if (SessionManager.isBlockedPreviewPath(relPath)) {
      throw new SessionPolicyError('VALIDATION_FAILED', 'file preview is blocked for this path');
    }
    return session.sandbox.readFile(relPath, maxBytes);
  }

  async destroySession(sessionId: string): Promise<void> {
    const session = this.#sessions.get(sessionId);
    if (session === undefined) return;
    this.#sessions.delete(sessionId);
    for (const [key, id] of this.#byUserProject) {
      if (id === sessionId) this.#byUserProject.delete(key);
    }
    if (session.idleTimer !== null) clearInterval(session.idleTimer);
    if (session.expiryTimer !== null) clearTimeout(session.expiryTimer);
    session.credential = null; // wipe secrets
    session.info.status = 'stopped';
    this.#emit(session, { type: 'status', sessionId, status: 'stopped' });
    await session.sandbox.destroy().catch(() => undefined);
  }

  /** Graceful shutdown: reap every sandbox (no abandoned containers). */
  async shutdown(): Promise<void> {
    await Promise.all([...this.#sessions.keys()].map((id) => this.destroySession(id)));
  }

  #requireOwned(sessionId: string, userId: string): ManagedSession {
    const session = this.#sessions.get(sessionId);
    if (session === undefined) {
      throw new SessionPolicyError('EXECUTION_SESSION_NOT_FOUND', 'Session not found');
    }
    if (session.userId !== userId) {
      // Do not leak existence across users.
      throw new SessionPolicyError('EXECUTION_SESSION_NOT_FOUND', 'Session not found');
    }
    return session;
  }

  #armTimers(session: ManagedSession): void {
    session.idleTimer = setInterval(() => {
      if (
        session.runningCommands === 0 &&
        Date.now() - session.lastActivity > session.info.limits.idleTimeoutMs
      ) {
        void this.destroySession(session.info.id);
      }
    }, 30_000);
    session.idleTimer.unref?.();
    session.expiryTimer = setTimeout(() => {
      void this.destroySession(session.info.id);
    }, session.info.limits.maxSessionDurationMs);
    session.expiryTimer.unref?.();
  }

  #emit(session: ManagedSession, event: SessionEvent): void {
    for (const listener of session.listeners) {
      try {
        listener(event);
      } catch {
        // listener failures must not break execution
      }
    }
  }
}

export type { Sandbox, SandboxFactory, SessionStatus };
