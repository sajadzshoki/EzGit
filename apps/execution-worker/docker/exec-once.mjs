#!/usr/bin/env node
/* eslint-disable no-undef -- plain node script (Buffer/setTimeout are node globals) */
/**
 * exec-once — the ONLY process the execution worker starts inside learner
 * containers. Receives one JSON request on stdin, performs a single operation
 * (git command / file listing / file read), streams NDJSON events on stdout,
 * and exits. No shell is involved anywhere.
 *
 * Security properties (docs/GIT-ENGINE.md §2, docs/SECURITY.md §3/§4):
 * - Spawns `git` with an argv array (shell: false) — no string interpolation.
 * - Refuses to run with a cwd outside the sandbox workspace.
 * - Credentials arrive as an ephemeral process environment (never argv, never
 *   files) and only for the duration of this process.
 * - Enforces the per-command timeout (SIGTERM → SIGKILL) on the git process
 *   group.
 *
 * stdin request:  { op: 'git'|'list'|'read', args?, path?, maxBytes?, timeoutMs?, credential? }
 * stdout events:  { t: 'out', s: 'stdout'|'stderr', d: string }
 *                 { t: 'exit', code: number, durationMs: number }
 *                 { t: 'result', data: unknown }
 *                 { t: 'err', message: string }
 */
import { spawn } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const WORKSPACE = process.env.EZGIT_WORKSPACE ?? '/workspace';

function emit(event) {
  process.stdout.write(`${JSON.stringify(event)}\n`);
}

function fail(message) {
  emit({ t: 'err', message: String(message).slice(0, 400) });
  process.exit(1);
}

/** Resolve a relative path and refuse anything escaping the workspace. */
function safeResolve(rel) {
  if (typeof rel !== 'string' || rel.includes('\u0000')) return null;
  const resolved = path.resolve(WORKSPACE, rel || '.');
  const root = path.resolve(WORKSPACE);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) return null;
  const segments = resolved.slice(root.length + 1).split(path.sep);
  if (segments.includes('.git') || segments.includes('.pristine')) return null;
  return resolved;
}

async function readRequest() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return JSON.parse(raw);
}

function runGit(request) {
  const args = Array.isArray(request.args) ? request.args : null;
  if (args === null || args.length === 0 || args.some((a) => typeof a !== 'string')) {
    fail('invalid args');
    return;
  }
  const cwd = safeResolve(request.cwd ?? '');
  if (cwd === null) fail('cwd escapes workspace');

  const env = {
    PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    HOME: '/home/ezgit',
    LANG: 'C.UTF-8',
    GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_NOSYSTEM: '1',
  };
  // Ephemeral credential injection: env only, wiped when this process exits.
  if (typeof request.credential === 'string' && request.credential.length > 0) {
    env.GIT_CONFIG_COUNT = '1';
    env.GIT_CONFIG_KEY_0 = 'http.extraHeader';
    env.GIT_CONFIG_VALUE_0 = `Authorization: Bearer ${request.credential}`;
    env.GIT_ASKPASS = '/bin/true';
  }

  const started = Date.now();
  const child = spawn('git', args, { cwd, env, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
  let settled = false;

  const timeoutMs = Math.min(Math.max(Number(request.timeoutMs) || 60000, 1000), 600000);
  const killer = setTimeout(() => {
    child.kill('SIGTERM');
    setTimeout(() => child.kill('SIGKILL'), 2000).unref();
  }, timeoutMs);

  const relay = (stream) => (buffer) => {
    // Redact any credential material defensively.
    const text = buffer.toString('utf8');
    const clean =
      typeof request.credential === 'string' && request.credential.length > 0
        ? text.split(request.credential).join('***')
        : text;
    emit({ t: 'out', s: stream, d: clean });
  };
  child.stdout.on('data', relay('stdout'));
  child.stderr.on('data', relay('stderr'));

  child.on('error', (error) => {
    if (settled) return;
    settled = true;
    clearTimeout(killer);
    emit({ t: 'exit', code: 127, durationMs: Date.now() - started });
    fail(error.message);
  });
  child.on('exit', (code, signal) => {
    if (settled) return;
    settled = true;
    clearTimeout(killer);
    emit({
      t: 'exit',
      code: signal !== null ? 137 : (code ?? 1),
      durationMs: Date.now() - started,
    });
    process.exit(0);
  });
}

async function listFiles(request) {
  const dir = safeResolve(request.path ?? '');
  if (dir === null) fail('path escapes workspace');
  const maxDepth = 4;
  const maxEntries = 400;
  const nodes = [];

  async function walk(abs, rel, depth) {
    if (depth > maxDepth || nodes.length >= maxEntries) return;
    let entries;
    try {
      entries = await readdir(abs, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) =>
      a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1,
    );
    for (const entry of entries) {
      if (nodes.length >= maxEntries) return;
      if (entry.name === '.git' || entry.name === '.pristine') continue;
      const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        nodes.push({ name: entry.name, path: childRel, type: 'dir' });
        await walk(path.join(abs, entry.name), childRel, depth + 1);
      } else if (entry.isFile()) {
        let size;
        try {
          size = (await stat(path.join(abs, entry.name))).size;
        } catch {
          size = undefined;
        }
        nodes.push({ name: entry.name, path: childRel, type: 'file', size });
      }
    }
  }

  await walk(
    dir,
    typeof request.path === 'string' ? request.path.replace(/^\/+|\/+$/g, '') : '',
    0,
  );
  emit({ t: 'result', data: { nodes } });
  process.exit(0);
}

async function readFileOp(request) {
  const abs = safeResolve(request.path ?? '');
  if (abs === null) fail('path escapes workspace');
  const maxBytes = Math.min(Math.max(Number(request.maxBytes) || 65536, 1), 512 * 1024);
  try {
    const buffer = await readFile(abs);
    const truncated = buffer.length > maxBytes;
    emit({
      t: 'result',
      data: {
        path: request.path,
        content: buffer.subarray(0, maxBytes).toString('utf8'),
        truncated,
      },
    });
    process.exit(0);
  } catch {
    fail('file not found');
  }
}

const request = await readRequest();
switch (request.op) {
  case 'git':
    runGit(request);
    break;
  case 'list':
    await listFiles(request);
    break;
  case 'read':
    await readFileOp(request);
    break;
  default:
    fail('unknown op');
}
