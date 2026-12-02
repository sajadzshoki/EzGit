/**
 * Typed environment configuration (docs/DEVELOPMENT-GUIDELINES.md §5).
 * This module is the ONLY place `process.env` is read; everything is zod-
 * validated at boot so misconfiguration fails fast.
 */
import { z } from 'zod';

const booleanish = z
  .union([z.boolean(), z.string()])
  .transform((value) => value === true || value === 'true' || value === '1');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  /** Frontend origin — CORS target + OAuth redirect destination. */
  WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
  /** Public base URL of this API (for OAuth callback construction). */
  API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
  /** Session cookie signing/verification secret (>= 32 chars). */
  EZGIT_SESSION_SECRET: z.string().min(32),
  /** base64-encoded 32-byte key for AES-256-GCM token sealing (TokenVault). */
  EZGIT_TOKEN_ENCRYPTION_KEY: z
    .string()
    .regex(/^[A-Za-z0-9+/]{43}=$/, 'expected base64 of exactly 32 bytes'),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),

  // GitHub App / OAuth credentials (docs/GITHUB-INTEGRATION.md §2).
  GITHUB_APP_CLIENT_ID: z.string().min(1),
  GITHUB_APP_CLIENT_SECRET: z.string().min(1),
  GITHUB_APP_ID: z.coerce.number().int().positive().optional(),
  GITHUB_APP_PRIVATE_KEY: z.string().optional(),
  GITHUB_APP_WEBHOOK_SECRET: z.string().optional(),

  // Endpoint overrides (tests/GHES).
  GITHUB_API_URL: z.string().url().default('https://api.github.com'),
  GITHUB_WEB_URL: z.string().url().default('https://github.com'),
  GITHUB_OAUTH_AUTHORIZE_URL: z.string().url().default('https://github.com/login/oauth/authorize'),
  GITHUB_OAUTH_TOKEN_URL: z.string().url().default('https://github.com/login/oauth/access_token'),

  /**
   * DEV/TEST ONLY: enables `POST /api/v1/auth/dev-login`. Hard-disabled when
   * NODE_ENV=production (see auth.controller.ts).
   */
  EZGIT_ENABLE_DEV_LOGIN: booleanish.default(false),

  /** Execution worker (internal service — docs/ARCHITECTURE.md §4). */
  EZGIT_WORKER_URL: z.string().url().default('http://127.0.0.1:4100'),
  EZGIT_WORKER_TOKEN: z.string().min(16).default('dev-worker-token-0123456789abcdef'),
});

export const DEV_WORKER_TOKEN = 'dev-worker-token-0123456789abcdef';

/**
 * Production misconfiguration guard (docs/SECURITY.md §6): development
 * defaults must never reach production.
 */
export function assertProductionSecrets(env: Env): void {
  if (env.NODE_ENV !== 'production') return;
  const problems: string[] = [];
  if (env.EZGIT_WORKER_TOKEN === DEV_WORKER_TOKEN) {
    problems.push('EZGIT_WORKER_TOKEN must be set explicitly in production');
  }
  if (env.EZGIT_SESSION_SECRET.length < 32) {
    problems.push('EZGIT_SESSION_SECRET must be at least 32 characters');
  }
  if (problems.length > 0) {
    throw new Error(`Unsafe production configuration:\n  - ${problems.join('\n  - ')}`);
  }
}

export type Env = z.infer<typeof envSchema>;

/** DI token for the validated environment. */
export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}
