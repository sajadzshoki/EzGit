/**
 * Worker environment (docs/GIT-ENGINE.md §4, DEPLOYMENT notes in GIT-ENGINE).
 */
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** Internal HTTP+WS port (never exposed publicly). */
  EZGIT_WORKER_PORT: z.coerce.number().int().positive().default(4100),
  /** Shared service token required on every internal call. */
  EZGIT_WORKER_TOKEN: z.string().min(16),
  EZGIT_SANDBOX_IMAGE: z.string().default('ezgit-executor:latest'),
  EZGIT_SANDBOX_CPU: z.coerce.number().positive().default(0.5),
  EZGIT_SANDBOX_MEMORY_MB: z.coerce.number().int().positive().default(512),
  EZGIT_SANDBOX_PIDS: z.coerce.number().int().positive().default(64),
  EZGIT_SANDBOX_NETWORK_MODE: z.string().default('bridge'),
  EZGIT_COMMAND_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  EZGIT_SESSION_IDLE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60_000),
  EZGIT_SESSION_MAX_DURATION_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(90 * 60_000),
  EZGIT_MAX_SESSIONS_PER_USER: z.coerce.number().int().positive().default(3),
  EZGIT_MAX_SESSIONS_TOTAL: z.coerce.number().int().positive().default(20),
  EZGIT_GITHUB_API_HOSTS: z.string().default('github.com,www.github.com,api.github.com'),
});

export type WorkerEnv = z.infer<typeof envSchema>;

export const WORKER_ENV = Symbol('WORKER_ENV');

export function loadWorkerEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid worker environment:\n${issues}`);
  }
  return parsed.data;
}
