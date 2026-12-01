/**
 * Execution worker entrypoint (docs/GIT-ENGINE.md §2). Binds the internal
 * HTTP+WS API; provisions sandboxes through Docker. SIGTERM reaps all
 * containers (graceful shutdown, §10).
 */
import { createServer } from 'node:http';

import Docker from 'dockerode';

import { loadWorkerEnv } from './env.js';
import { DockerSandbox, type DockerSandboxConfig } from './docker-sandbox.js';
import { attachWorkerWebSocket, createWorkerApp } from './server.js';
import { SessionManager } from './session-manager.js';
import type { SandboxFactory } from './sandbox.port.js';

const env = loadWorkerEnv();

const docker = new Docker({ socketPath: '/var/run/docker.sock' });
const sandboxConfig: DockerSandboxConfig = {
  image: env.EZGIT_SANDBOX_IMAGE,
  nanoCpus: Math.round(env.EZGIT_SANDBOX_CPU * 1e9),
  memoryBytes: env.EZGIT_SANDBOX_MEMORY_MB * 1024 * 1024,
  pidsLimit: env.EZGIT_SANDBOX_PIDS,
  networkMode: env.EZGIT_SANDBOX_NETWORK_MODE,
  execTimeoutMs: env.EZGIT_COMMAND_TIMEOUT_MS,
};

const factory: SandboxFactory = {
  create: (spec) => new DockerSandbox(docker, sandboxConfig, spec.id),
};

const manager = new SessionManager(factory, {
  maxSessionsPerUser: env.EZGIT_MAX_SESSIONS_PER_USER,
  maxSessionsTotal: env.EZGIT_MAX_SESSIONS_TOTAL,
});

const app = createWorkerApp(manager, env);
const server = createServer(app);
attachWorkerWebSocket(server, manager, env);

server.listen(env.EZGIT_WORKER_PORT, '0.0.0.0', () => {
  // eslint-disable-next-line no-console
  console.log(`ezgit-execution-worker listening on 0.0.0.0:${env.EZGIT_WORKER_PORT}`);
});

async function shutdown(signal: string): Promise<void> {
  // eslint-disable-next-line no-console
  console.log(`received ${signal} — reaping sandboxes`);
  await manager.shutdown();
  server.close();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
