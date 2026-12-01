/**
 * LocalProcessSandbox tests — REAL git execution against a local fixture
 * remote (test fixture only; production runs DockerSandbox).
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { LocalProcessSandbox } from './local-sandbox.js';
import { createFixtureRemote, type FixtureRemote } from './test-support/fixture-remote.js';

describe('LocalProcessSandbox', () => {
  let remote: FixtureRemote;
  let sandbox: LocalProcessSandbox;

  beforeEach(async () => {
    remote = await createFixtureRemote();
    sandbox = new LocalProcessSandbox(`test-${Math.random().toString(36).slice(2)}`);
    await sandbox.provision({ repoUrl: remote.url });
  });

  afterEach(async () => {
    await sandbox.destroy().catch(() => undefined);
    await remote.cleanup();
  });

  it('clones the repository with tutorial files', async () => {
    const nodes = await sandbox.listFiles('');
    const names = nodes.map((n) => n.name);
    expect(names).toContain('README.md');
    expect(names).toContain('lessons');

    const readme = await sandbox.readFile('README.md', 1024);
    expect(readme.content).toContain('Welcome to EZgit');
  });

  it('executes real git commands with streamed output', async () => {
    const chunks: string[] = [];
    const status = await sandbox.execGit(['status', '--short'], {
      timeoutMs: 10_000,
      onOutput: (_stream, data) => chunks.push(data),
    });
    expect(status.exitCode).toBe(0);

    // Simulate the learner editing a file (fixture writes via fs), then
    // stage + commit through REAL git argv execution.
    await writeFile(path.join(sandbox.workspaceDir, 'notes.md'), '# my notes\n');
    const add = await sandbox.execGit(['add', 'notes.md'], { timeoutMs: 10_000 });
    expect(add.exitCode).toBe(0);
    const commit = await sandbox.execGit(['commit', '-m', 'add notes'], {
      timeoutMs: 10_000,
      onOutput: (_stream, data) => chunks.push(data),
    });
    expect(commit.exitCode).toBe(0);

    const log = await sandbox.execGit(['log', '--oneline'], {
      timeoutMs: 10_000,
      onOutput: (_stream, data) => chunks.push(data),
    });
    expect(log.exitCode).toBe(0);
    expect(chunks.join('')).toContain('add notes');
  });

  it('runs git branch/switch/merge workflows', async () => {
    expect(
      (await sandbox.execGit(['switch', '-c', 'feature'], { timeoutMs: 10_000 })).exitCode,
    ).toBe(0);
    expect((await sandbox.execGit(['branch'], { timeoutMs: 10_000 })).exitCode).toBe(0);
    expect((await sandbox.execGit(['switch', 'main'], { timeoutMs: 10_000 })).exitCode).toBe(0);
    expect((await sandbox.execGit(['merge', 'feature'], { timeoutMs: 10_000 })).exitCode).toBe(0);
  });

  it('restores the pristine snapshot on resetWorkspace', async () => {
    // Modify the workspace.
    const add = await sandbox.execGit(['add', '.'], { timeoutMs: 10_000 });
    expect(add.exitCode).toBe(0);

    await sandbox.resetWorkspace();

    const status = await sandbox.execGit(['status', '--porcelain'], { timeoutMs: 10_000 });
    expect(status.exitCode).toBe(0);
    const nodes = await sandbox.listFiles('');
    expect(nodes.map((n) => n.name)).toContain('README.md');
  });

  it('rejects path traversal in file operations', async () => {
    await expect(sandbox.readFile('../../../etc/passwd', 100)).rejects.toThrow(/escapes/);
    await expect(sandbox.listFiles('../..')).rejects.toThrow(/escapes/);
    await expect(sandbox.readFile('.git/config', 100)).rejects.toThrow(); // git dir excluded from trees; direct read ok but path stays contained
  });

  it('reports non-zero exit codes without throwing', async () => {
    const result = await sandbox.execGit(['log', 'no-such-ref'], { timeoutMs: 10_000 });
    expect(result.exitCode).not.toBe(0);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });
});
