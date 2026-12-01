/**
 * LocalProcessSandbox — TEST FIXTURE ONLY (docs/GIT-ENGINE.md §10).
 *
 * Runs real `git` via argv-based spawning in a temp directory, mirroring the
 * exec-once semantics used inside Docker. It lets the session lifecycle,
 * command policy, reset, and streaming tests exercise REAL git behavior
 * against local fixture remotes without Docker or network. The production
 * runtime never constructs this class (see `DockerSandbox`).
 */
import { spawn } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';

import type { FileNode, FilePreview } from '@ezgit/git-core';

import type {
  Sandbox,
  SandboxExecOptions,
  SandboxExecResult,
  SandboxProvisionSpec,
} from './sandbox.port.js';

const PRISTINE_DIR = '.pristine';
const MAX_TREE_DEPTH = 4;
const MAX_TREE_ENTRIES = 400;

export class LocalProcessSandbox implements Sandbox {
  readonly #root: string;

  constructor(id: string, baseDir: string = path.join(tmpdir(), 'ezgit-sandbox-tests')) {
    this.#root = path.join(baseDir, id);
  }

  provisioned(): boolean {
    return false; // checked via fs in provision
  }

  /** TEST FIXTURE ONLY: host path of the sandbox workspace. */
  get workspaceDir(): string {
    return path.join(this.#root, 'workspace');
  }

  async provision(spec: SandboxProvisionSpec): Promise<void> {
    await mkdir(this.#root, { recursive: true });
    const target = path.join(this.#root, 'workspace');
    await this.#runGit(
      ['clone', spec.repoUrl, target],
      {
        timeoutMs: 60_000,
        credential: spec.credential ?? null,
      },
      this.#root,
    ).then((result) => {
      if (result.exitCode !== 0) throw new Error(`clone failed (${result.exitCode})`);
    });
    // Pristine snapshot for fast local reset (docs/GIT-ENGINE.md §8.2).
    // Stored as a SIBLING of the workspace to avoid nesting copies.
    await cp(target, path.join(this.#root, PRISTINE_DIR), { recursive: true });
  }

  async execGit(args: string[], opts: SandboxExecOptions): Promise<SandboxExecResult> {
    return this.#runGit(args, opts, path.join(this.#root, 'workspace'));
  }

  async listFiles(subPath: string): Promise<FileNode[]> {
    const base = this.#resolve(subPath);
    const nodes: FileNode[] = [];
    const walk = async (abs: string, rel: string, depth: number): Promise<void> => {
      if (depth > MAX_TREE_DEPTH || nodes.length >= MAX_TREE_ENTRIES) return;
      const entries = await readdir(abs, { withFileTypes: true }).catch(() => []);
      entries.sort((a, b) =>
        a.isDirectory() === b.isDirectory()
          ? a.name.localeCompare(b.name)
          : a.isDirectory()
            ? -1
            : 1,
      );
      for (const entry of entries) {
        if (nodes.length >= MAX_TREE_ENTRIES) return;
        if (entry.name === '.git' || entry.name === PRISTINE_DIR) continue;
        const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (entry.isDirectory()) {
          nodes.push({ name: entry.name, path: childRel, type: 'dir' });
          await walk(path.join(abs, entry.name), childRel, depth + 1);
        } else if (entry.isFile()) {
          const size = (await stat(path.join(abs, entry.name))).size;
          nodes.push({ name: entry.name, path: childRel, type: 'file', size });
        }
      }
    };
    await walk(base, subPath.replace(/^\/+|\/+$/g, ''), 0);
    return nodes;
  }

  async readFile(relPath: string, maxBytes: number): Promise<FilePreview> {
    const abs = this.#resolve(relPath);
    const buffer = await readFile(abs);
    return {
      path: relPath,
      content: buffer.subarray(0, maxBytes).toString('utf8'),
      truncated: buffer.length > maxBytes,
    };
  }

  async resetWorkspace(): Promise<void> {
    const workspace = path.join(this.#root, 'workspace');
    const pristine = path.join(this.#root, PRISTINE_DIR);
    const backup = path.join(this.#root, 'reset-backup');
    await rm(backup, { recursive: true, force: true });
    await cp(workspace, backup, { recursive: true }); // best-effort archive
    // Wipe the workspace, then restore the pristine snapshot.
    for (const entry of await readdir(workspace)) {
      await rm(path.join(workspace, entry), { recursive: true, force: true });
    }
    for (const entry of await readdir(pristine)) {
      await cp(path.join(pristine, entry), path.join(workspace, entry), { recursive: true });
    }
  }

  async destroy(): Promise<void> {
    await rm(this.#root, { recursive: true, force: true });
  }

  #resolve(rel: string): string {
    const root = path.join(this.#root, 'workspace');
    const resolved = path.resolve(root, rel || '.');
    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
      throw new Error('path escapes the workspace');
    }
    const relative = resolved.slice(root.length + 1);
    if (
      relative.split(path.sep).includes('.git') ||
      relative.split(path.sep).includes('.pristine')
    ) {
      throw new Error('path escapes the workspace');
    }
    return resolved;
  }

  async #runGit(
    args: string[],
    opts: Omit<SandboxExecOptions, 'onOutput'> & {
      onOutput?: SandboxExecOptions['onOutput'];
    },
    cwd: string = path.join(this.#root, 'workspace'),
  ): Promise<SandboxExecResult> {
    const env: NodeJS.ProcessEnv = {
      PATH: process.env['PATH'] ?? '/usr/bin:/bin',
      HOME: this.#root,
      LANG: 'C.UTF-8',
      GIT_TERMINAL_PROMPT: '0',
      GIT_CONFIG_NOSYSTEM: '1',
      // Deterministic identity for fixture commits.
      GIT_AUTHOR_NAME: 'EZgit Test',
      GIT_AUTHOR_EMAIL: 'test@ezgit.invalid',
      GIT_COMMITTER_NAME: 'EZgit Test',
      GIT_COMMITTER_EMAIL: 'test@ezgit.invalid',
    };
    if (typeof opts.credential === 'string' && opts.credential.length > 0) {
      env['GIT_CONFIG_COUNT'] = '1';
      env['GIT_CONFIG_KEY_0'] = 'http.extraHeader';
      env['GIT_CONFIG_VALUE_0'] = `Authorization: Bearer ${opts.credential}`;
    }
    const started = Date.now();
    return new Promise<SandboxExecResult>((resolve) => {
      const child = spawn('git', args, {
        cwd,
        env,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let settled = false;
      const finish = (exitCode: number): void => {
        if (settled) return;
        settled = true;
        clearTimeout(killer);
        resolve({ exitCode, durationMs: Date.now() - started });
      };
      const killer = setTimeout(() => {
        child.kill('SIGTERM');
        setTimeout(() => child.kill('SIGKILL'), 2000).unref();
      }, opts.timeoutMs);

      const relay = (stream: 'stdout' | 'stderr') => (buffer: Buffer) => {
        const text = buffer.toString('utf8');
        const clean =
          typeof opts.credential === 'string' && opts.credential.length > 0
            ? text.split(opts.credential).join('***')
            : text;
        opts.onOutput?.(stream, clean);
      };
      child.stdout.on('data', relay('stdout'));
      child.stderr.on('data', relay('stderr'));
      child.on('error', () => finish(127));
      child.on('exit', (code, signal) => finish(signal !== null ? 137 : (code ?? 1)));
    });
  }
}
