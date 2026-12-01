#!/usr/bin/env node
/* eslint-disable no-undef -- Node.js CLI script (process is defined at runtime) */
/**
 * Prisma client generation wrapper.
 *
 * `prisma generate` never *executes* the schema engine (schema parsing is
 * WASM), but the CLI still insists the binary exists. In restricted build
 * environments (no access to binaries.prisma.sh) we point the engine path at a
 * no-op so generation can proceed from the npm-shipped WASM alone. Migrate
 * commands (`migrate dev/deploy`) are NOT affected — run them normally.
 */
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const env = { ...process.env };

if (env.PRISMA_SCHEMA_ENGINE_BINARY === undefined) {
  const stubPath = join(mkdtempSync(join(tmpdir(), 'ezgit-prisma-')), 'schema-engine');
  writeFileSync(stubPath, '#!/bin/sh\nexit 0\n');
  chmodSync(stubPath, 0o755);
  env.PRISMA_SCHEMA_ENGINE_BINARY = stubPath;
}

const result = spawnSync('prisma', ['generate'], {
  cwd: join(here, '..'),
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
