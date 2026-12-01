/**
 * DockerSandbox — the production isolation boundary (docs/GIT-ENGINE.md §2,
 * docs/SECURITY.md §4).
 *
 * One container per session:
 * - image `ezgit-executor` (non-root `ezgit` user, tini PID 1)
 * - CPU / memory / PID limits at container create
 * - no docker socket, no host mounts, no secrets, non-privileged
 * - learner commands run via `node /opt/ezgit/exec-once.mjs` (argv-only git,
 *   ephemeral credential env, per-command timeout)
 *
 * The worker (trusted) holds the Docker socket; learner containers never do.
 */
import Docker from 'dockerode';

import type { FileNode, FilePreview } from '@ezgit/git-core';

import type {
  Sandbox,
  SandboxExecOptions,
  SandboxExecResult,
  SandboxProvisionSpec,
} from './sandbox.port.js';

export interface DockerSandboxConfig {
  image: string;
  /** 1 CPU = 1e9 nano CPUs. */
  nanoCpus: number;
  memoryBytes: number;
  pidsLimit: number;
  /** e.g. 'bridge' or a filtered docker network name. */
  networkMode: string;
  execTimeoutMs: number;
}

export class DockerSandbox implements Sandbox {
  readonly #docker: Docker;
  readonly #config: DockerSandboxConfig;
  readonly #name: string;
  #container: Docker.Container | null = null;

  constructor(docker: Docker, config: DockerSandboxConfig, id: string) {
    this.#docker = docker;
    this.#config = config;
    this.#name = `ezgit-sb-${id}`;
  }

  provisioned(): boolean {
    return this.#container !== null;
  }

  async provision(spec: SandboxProvisionSpec): Promise<void> {
    this.#container = await this.#docker.createContainer({
      name: this.#name,
      Image: this.#config.image,
      User: 'ezgit',
      Entrypoint: ['/sbin/tini', '--'],
      Cmd: ['sleep', 'infinity'],
      HostConfig: {
        NanoCpus: this.#config.nanoCpus,
        Memory: this.#config.memoryBytes,
        MemorySwap: this.#config.memoryBytes,
        PidsLimit: this.#config.pidsLimit,
        NetworkMode: this.#config.networkMode,
        // Defense in depth — learner containers are locked down:
        Privileged: false,
        ReadonlyRootfs: false,
        CapDrop: ['ALL'],
        SecurityOpt: ['no-new-privileges'],
        Tmpfs: { '/tmp': 'rw,noexec,nosuid,size=64m' },
      },
      WorkingDir: '/workspace',
      Env: ['EZGIT_WORKSPACE=/workspace'],
    });
    await this.#container.start();
    const clone = await this.execGit(['clone', spec.repoUrl, 'workspace'], {
      timeoutMs: this.#config.execTimeoutMs,
      credential: spec.credential ?? null,
    });
    if (clone.exitCode !== 0) {
      throw new Error(`repository clone failed (exit ${clone.exitCode})`);
    }
    await this.execGit(['-C', 'workspace', 'config', 'user.name', 'EZgit Learner'], {
      timeoutMs: 10_000,
    });
    await this.execGit(['-C', 'workspace', 'config', 'user.email', 'learner@ezgit.invalid'], {
      timeoutMs: 10_000,
    });
    await this.execGit(['-C', 'workspace', 'fetch', 'origin'], {
      timeoutMs: this.#config.execTimeoutMs,
      credential: spec.credential ?? null,
    });
    // Pristine snapshot (sibling of the workspace) for local reset.
    await this.#execRaw(
      [
        'sh',
        '-c',
        'rm -rf /workspace/.pristine && cp -a /workspace/workspace /workspace/.pristine',
      ],
      30_000,
    );
  }

  async execGit(args: string[], opts: SandboxExecOptions): Promise<SandboxExecResult> {
    const started = Date.now();
    const request = {
      op: 'git',
      args,
      cwd: 'workspace',
      timeoutMs: Math.min(Math.max(opts.timeoutMs, 1000), 600_000),
      credential: opts.credential ?? undefined,
    };
    const events = await this.#execOnce(request);
    for (const event of events) {
      if (event.t === 'out' && (event.s === 'stdout' || event.s === 'stderr')) {
        opts.onOutput?.(event.s, event.d ?? '');
      }
    }
    const exit = events.find((event) => event.t === 'exit');
    return {
      exitCode: exit?.code ?? 1,
      durationMs: exit?.durationMs ?? Date.now() - started,
    };
  }

  async listFiles(subPath: string): Promise<FileNode[]> {
    const events = await this.#execOnce({
      op: 'list',
      path: `workspace/${subPath}`.replace(/\/+/g, '/'),
    });
    const result = events.find((event) => event.t === 'result');
    return (result?.data as { nodes: FileNode[] } | undefined)?.nodes ?? [];
  }

  async readFile(relPath: string, maxBytes: number): Promise<FilePreview> {
    const events = await this.#execOnce({
      op: 'read',
      path: `workspace/${relPath}`.replace(/\/+/g, '/'),
      maxBytes,
    });
    const result = events.find((event) => event.t === 'result');
    return (
      (result?.data as FilePreview | undefined) ?? {
        path: relPath,
        content: '',
        truncated: false,
      }
    );
  }

  async resetWorkspace(): Promise<void> {
    // Best-effort archive, then restore the pristine snapshot (§8.2).
    await this.#execRaw(
      [
        'sh',
        '-c',
        'cd /workspace/workspace && tar czf /tmp/reset-backup.tar.gz . 2>/dev/null; ' +
          'find /workspace/workspace -mindepth 1 -maxdepth 1 -exec rm -rf {} +; ' +
          'cp -a /workspace/.pristine/. /workspace/workspace/',
      ],
      60_000,
    );
  }

  async destroy(): Promise<void> {
    if (this.#container === null) return;
    const container = this.#container;
    this.#container = null;
    await container.stop({ t: 5 }).catch(() => undefined);
    await container.remove({ force: true }).catch(() => undefined);
  }

  /** Runs a raw argv inside the container (trusted worker operations only). */
  async #execRaw(cmd: string[], timeoutMs: number): Promise<void> {
    const container = this.#requireContainer();
    const exec = await container.exec({
      Cmd: cmd,
      User: 'ezgit',
      WorkingDir: '/workspace',
      AttachStdout: true,
      AttachStderr: true,
    });
    const stream = await exec.start({ hijack: true, stdin: false });
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => resolve(), timeoutMs);
      stream.on('end', () => {
        clearTimeout(timer);
        resolve();
      });
      stream.on('error', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    stream.destroy();
  }

  /** Runs exec-once and collects its NDJSON events. */
  async #execOnce(request: Record<string, unknown>): Promise<
    Array<{
      t: string;
      s?: 'stdout' | 'stderr';
      d?: string;
      code?: number;
      durationMs?: number;
      data?: unknown;
      message?: string;
    }>
  > {
    const container = this.#requireContainer();
    const exec = await container.exec({
      Cmd: ['node', '/opt/ezgit/exec-once.mjs'],
      User: 'ezgit',
      WorkingDir: '/workspace',
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
    });
    const stream = await exec.start({ hijack: true, stdin: true });
    stream.write(`${JSON.stringify(request)}\n`);
    // exec-once closes stdin by reading to EOF — half-close via end().
    stream.end();

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 300_000);
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => {
        clearTimeout(timer);
        resolve();
      });
      stream.on('error', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    stream.destroy();

    return Buffer.concat(chunks)
      .toString('utf8')
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .flatMap((line) => {
        try {
          return [JSON.parse(line) as { t: string }];
        } catch {
          return [];
        }
      });
  }

  #requireContainer(): Docker.Container {
    if (this.#container === null) throw new Error('sandbox not provisioned');
    return this.#container;
  }
}
