/**
 * Test fixture: a local bare "GitHub-like" remote seeded with tutorial files.
 * Uses real git via argv spawning in temp dirs — no network
 * (docs/GIT-ENGINE.md §10).
 */
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

export interface FixtureRemote {
  /** Local path usable as `repoUrl` for clone. */
  url: string;
  dir: string;
  cleanup(): Promise<void>;
}

async function git(args: string[], cwd: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn('git', args, {
      cwd,
      shell: false,
      env: {
        PATH: process.env['PATH'] ?? '/usr/bin:/bin',
        HOME: cwd,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_AUTHOR_NAME: 'Fixture',
        GIT_AUTHOR_EMAIL: 'fixture@ezgit.invalid',
        GIT_COMMITTER_NAME: 'Fixture',
        GIT_COMMITTER_EMAIL: 'fixture@ezgit.invalid',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`git ${args.join(' ')} failed (${code})`)),
    );
  });
}

export async function createFixtureRemote(): Promise<FixtureRemote> {
  const dir = await mkdtemp(path.join(tmpdir(), 'ezgit-fixture-'));
  const bare = path.join(dir, 'origin.git');
  const seed = path.join(dir, 'seed');
  await mkdir(bare, { recursive: true });
  await git(['init', '--bare', '-b', 'main', bare], dir);
  await git(['clone', bare, seed], dir);
  await writeFile(path.join(seed, 'README.md'), '# Tutorial 1\n\nWelcome to EZgit.\n');
  await mkdir(path.join(seed, 'lessons'), { recursive: true });
  await writeFile(path.join(seed, 'lessons', '01-basics.md'), '# Getting started\n\ngit status\n');
  await git(['add', '.'], seed);
  await git(['commit', '-m', 'initial tutorial files'], seed);
  await git(['push', 'origin', 'main'], seed);

  return {
    url: bare,
    dir,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true });
    },
  };
}
