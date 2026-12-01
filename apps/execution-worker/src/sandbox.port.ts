/**
 * Sandbox port — the isolation boundary of the execution engine. Production
 * runs learner commands in Docker containers (`DockerSandbox`); tests use
 * `LocalProcessSandbox` (real git in a temp dir — test fixture only) or
 * in-memory fakes. NOTHING in this package executes learner commands on the
 * application host outside of tests (docs/GIT-ENGINE.md §2).
 */
import type { FileNode, FilePreview } from '@ezgit/git-core';

export interface SandboxProvisionSpec {
  /** https://github.com/owner/name — cloned into the sandbox workspace. */
  repoUrl: string;
  /** Ephemeral GitHub credential for the clone; never persisted. */
  credential?: string | null;
}

export interface SandboxExecOptions {
  timeoutMs: number;
  onOutput?: (stream: 'stdout' | 'stderr', data: string) => void;
  /** Ephemeral credential for network operations; never persisted. */
  credential?: string | null;
}

export interface SandboxExecResult {
  exitCode: number;
  durationMs: number;
}

export interface Sandbox {
  /** True when the workspace currently holds a repository. */
  provisioned(): boolean;
  provision(spec: SandboxProvisionSpec): Promise<void>;
  /** Runs `git <args>` (argv only) inside the sandbox workspace. */
  execGit(args: string[], opts: SandboxExecOptions): Promise<SandboxExecResult>;
  listFiles(subPath: string): Promise<FileNode[]>;
  readFile(relPath: string, maxBytes: number): Promise<FilePreview>;
  /**
   * Restores the pristine snapshot taken at provision (ResetMode 'workspace':
   * fast local recovery, remote untouched — docs/GIT-ENGINE.md §8).
   */
  resetWorkspace(): Promise<void>;
  destroy(): Promise<void>;
}

export interface SandboxSpec {
  /** Unique sandbox id (maps to container name). */
  id: string;
}

/** Factory used by the SessionManager (DI token). */
export interface SandboxFactory {
  create(spec: SandboxSpec): Sandbox;
}

export const SANDBOX_FACTORY = Symbol('SANDBOX_FACTORY');
