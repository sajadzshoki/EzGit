import { describe, expect, it } from 'vitest';

import {
  GitCommandPolicy,
  isAllowedRemoteUrl,
  isSafeRef,
  isSafeRelativePath,
  validateCommand,
} from './command-policy.js';

const req = (...args: string[]) => ({ binary: 'git' as const, args });

describe('validateCommand — structure', () => {
  it('accepts the core learning command set', () => {
    const allowed = [
      ['status'],
      ['status', '--short'],
      ['init'],
      ['init', '-b', 'main'],
      ['add', '.'],
      ['add', 'README.md', 'src/app.ts'],
      ['commit', '-m', 'first commit'],
      ['commit', '-am', 'quick fix'],
      ['log', '--oneline', '-n', '5'],
      ['log', '-p', '--', 'README.md'],
      ['diff', '--stat'],
      ['branch', 'feature'],
      ['branch', '-a'],
      ['branch', '-m', 'old', 'new'],
      ['switch', '-c', 'feature'],
      ['switch', 'main'],
      ['checkout', '-b', 'feature'],
      ['checkout', '--', 'file.txt'],
      ['merge', 'feature'],
      ['merge', '--no-ff', 'feature'],
      ['merge', '--abort'],
      ['remote', '-v'],
      ['remote', 'add', 'upstream', 'https://github.com/other/repo.git'],
      ['remote', 'show', 'origin'],
      ['fetch', 'origin'],
      ['fetch', '--depth', '1', 'origin'],
      ['pull', 'origin', 'main'],
      ['pull', '--rebase'],
      ['push', 'origin', 'main'],
      ['push', '-u', 'origin', 'feature'],
      ['stash'],
      ['stash', 'list'],
      ['stash', 'pop'],
      ['stash', 'drop', 'stash@{0}'],
    ];
    for (const args of allowed) {
      expect(validateCommand(req(...args)), `git ${args.join(' ')}`).toMatchObject({ ok: true });
    }
  });

  it('rejects anything that is not the git binary', () => {
    expect(validateCommand({ binary: 'sh', args: ['status'] })).toMatchObject({ ok: false });
  });

  it('rejects non-allowlisted subcommands and alias attempts', () => {
    for (const args of [
      ['rm', '-rf', '.'],
      ['config', '--list'],
      ['help'],
      ['st'],
      ['rebase', '-i'],
      ['reset', '--hard'],
      ['clean', '-fdx'],
      ['clone', 'https://evil.test/x'],
      ['submodule', 'update'],
      ['filter-branch'],
    ]) {
      expect(validateCommand(req(...args)), `git ${args.join(' ')}`).toMatchObject({
        ok: false,
        code: 'COMMAND_NOT_ALLOWED',
      });
    }
  });

  it('rejects empty/oversized/control-character argument vectors', () => {
    expect(validateCommand(req())).toMatchObject({ ok: false });
    expect(validateCommand(req(...Array.from({ length: 30 }, () => 'x')))).toMatchObject({
      ok: false,
    });
    expect(validateCommand(req('status', ''))).toMatchObject({ ok: false });
    expect(validateCommand(req('status', 'a'.repeat(600)))).toMatchObject({ ok: false });
    expect(validateCommand(req('commit', '-m', 'bad\nnewline'))).toMatchObject({ ok: false });
    expect(validateCommand(req('commit', '-m', 'bad\u0000nul'))).toMatchObject({ ok: false });
  });
});

describe('validateCommand — dangerous flags', () => {
  it('rejects config/env/external-program injection flags everywhere', () => {
    const dangerous = [
      ['status', '--exec-path=/tmp/evil'],
      ['status', '--config-env=PATH'],
      ['log', '--git-dir=/etc'],
      ['log', '--work-tree=/'],
      ['fetch', '--upload-pack=evil.sh'],
      ['push', '--receive-pack=evil.sh'],
      ['fetch', '--recurse-submodules=all'],
      ['diff', '--pathspec-from-file=/etc/passwd'],
      ['commit', '--no-verify'],
      ['commit', '--gpg-sign'],
      ['commit', '--signed'],
    ];
    for (const args of dangerous) {
      expect(validateCommand(req(...args)), `git ${args.join(' ')}`).toMatchObject({
        ok: false,
        code: 'COMMAND_NOT_ALLOWED',
      });
    }
  });

  it('rejects interactive flags on the right subcommands but allows log -p', () => {
    expect(validateCommand(req('add', '-p'))).toMatchObject({ ok: false });
    expect(validateCommand(req('add', '--patch'))).toMatchObject({ ok: false });
    expect(validateCommand(req('stash', '-p'))).toMatchObject({ ok: false });
    expect(validateCommand(req('commit', '-e'))).toMatchObject({ ok: false });
    expect(validateCommand(req('merge', '--edit'))).toMatchObject({ ok: false });
    expect(validateCommand(req('log', '-p'))).toMatchObject({ ok: true });
    expect(validateCommand(req('log', '--patch'))).toMatchObject({ ok: true });
  });

  it('rejects remote-destroying push flags', () => {
    for (const flag of ['--force', '-f', '--force-with-lease', '--mirror', '--delete', '--prune']) {
      expect(validateCommand(req('push', 'origin', flag)), flag).toMatchObject({ ok: false });
    }
    // `git remote prune` (local remote-tracking cleanup) is a different action.
    expect(validateCommand(req('remote', 'prune', 'origin'))).toMatchObject({ ok: true });
  });

  it('rejects inline --flag=value smuggling of denied flags', () => {
    expect(validateCommand(req('status', '--exec-path=/tmp/x'))).toMatchObject({ ok: false });
    expect(validateCommand(req('push', '--force=true'))).toMatchObject({ ok: false });
  });

  it('handles value-taking options without swallowing operands', () => {
    expect(validateCommand(req('commit', '-m', 'hello world'))).toMatchObject({ ok: true });
    expect(validateCommand(req('commit', '-m'))).toMatchObject({ ok: false }); // missing value
    expect(validateCommand(req('log', '-n', '3', 'main'))).toMatchObject({ ok: true });
    // `-u` has an optional value: must NOT eat the next operand.
    expect(validateCommand(req('status', '-u'))).toMatchObject({ ok: true });
    // Value-taking short flag not last in cluster.
    expect(validateCommand(req('commit', '-ma', 'x'))).toMatchObject({ ok: false });
  });
});

describe('validateCommand — operands', () => {
  it('blocks path traversal and absolute paths', () => {
    const attacks = [
      ['add', '../../../etc/passwd'],
      ['add', 'foo/../../bar'],
      ['checkout', '--', '/etc/passwd'],
      ['add', '/'],
      ['add', 'C:\\Windows'],
      ['init', '../outside'],
      ['diff', '..', 'main'],
    ];
    for (const args of attacks) {
      expect(validateCommand(req(...args)), `git ${args.join(' ')}`).toMatchObject({ ok: false });
    }
  });

  it('blocks .git internals and option-injection filenames', () => {
    expect(validateCommand(req('add', '.git/config'))).toMatchObject({ ok: false });
    expect(validateCommand(req('add', '.git'))).toMatchObject({ ok: false });
    expect(validateCommand(req('add', 'a/.git/b'))).toMatchObject({ ok: false });
    expect(validateCommand(req('checkout', '--', '--exec-path=evil'))).toMatchObject({ ok: false });
  });

  it('validates branch/ref names', () => {
    expect(validateCommand(req('branch', 'feature/x-1'))).toMatchObject({ ok: true });
    expect(validateCommand(req('branch', 'bad name'))).toMatchObject({ ok: false });
    expect(validateCommand(req('branch', 'a;rm -rf'))).toMatchObject({ ok: false });
    expect(validateCommand(req('merge', '$(whoami)'))).toMatchObject({ ok: false });
    expect(validateCommand(req('branch', 'x.lock'))).toMatchObject({ ok: false });
    expect(validateCommand(req('branch', '..'))).toMatchObject({ ok: false });
  });

  it('validates refspecs and blocks force refspecs', () => {
    expect(validateCommand(req('push', 'origin', 'main'))).toMatchObject({ ok: true });
    expect(validateCommand(req('push', 'origin', 'main:refs/heads/main'))).toMatchObject({
      ok: true,
    });
    expect(validateCommand(req('push', 'origin', '+main'))).toMatchObject({ ok: false });
    expect(validateCommand(req('push', 'origin', 'main:main;whoami'))).toMatchObject({ ok: false });
    expect(validateCommand(req('fetch', 'origin', '--upload-pack'))).toMatchObject({ ok: false });
  });

  it('restricts remote URLs to GitHub hosts and rejects credential smuggling', () => {
    expect(
      validateCommand(req('remote', 'add', 'origin', 'https://github.com/u/r.git')),
    ).toMatchObject({ ok: true });
    expect(validateCommand(req('remote', 'add', 'origin', 'git@github.com:u/r.git'))).toMatchObject(
      { ok: true },
    );
    expect(
      validateCommand(req('remote', 'add', 'origin', 'https://evil.test/u/r.git')),
    ).toMatchObject({ ok: false });
    expect(
      validateCommand(req('remote', 'add', 'origin', 'https://token@github.com/u/r.git')),
    ).toMatchObject({ ok: false });
    expect(validateCommand(req('remote', 'add', 'origin', 'ext::sh -c evil'))).toMatchObject({
      ok: false,
    });
    expect(
      validateCommand(req('remote', 'set-url', 'origin', 'https://evil.test/x')),
    ).toMatchObject({ ok: false });
    expect(validateCommand(req('remote', 'rm', 'origin'))).toMatchObject({ ok: true });
  });

  it('caps the number of operands', () => {
    const many = ['add', ...Array.from({ length: 10 }, (_, i) => `f${i}.txt`)];
    expect(validateCommand(req(...many))).toMatchObject({ ok: false });
  });
});

describe('helpers', () => {
  it('isSafeRelativePath', () => {
    expect(isSafeRelativePath('src/app.ts')).toBe(true);
    expect(isSafeRelativePath('.')).toBe(true);
    expect(isSafeRelativePath('..')).toBe(false);
    expect(isSafeRelativePath('/abs')).toBe(false);
    expect(isSafeRelativePath('-x')).toBe(false);
    expect(isSafeRelativePath('a/../b')).toBe(false);
  });

  it('isSafeRef', () => {
    expect(isSafeRef('main')).toBe(true);
    expect(isSafeRef('feature/x')).toBe(true);
    expect(isSafeRef('a b')).toBe(false);
    expect(isSafeRef('--force')).toBe(false);
    expect(isSafeRef('a..b')).toBe(false);
  });

  it('isAllowedRemoteUrl', () => {
    const hosts = ['github.com'];
    expect(isAllowedRemoteUrl('https://github.com/a/b', hosts)).toBe(true);
    expect(isAllowedRemoteUrl('https://gitea.test/a/b', hosts)).toBe(false);
    expect(isAllowedRemoteUrl('file:///etc/passwd', hosts)).toBe(false);
  });
});

describe('GitCommandPolicy', () => {
  it('implements the CommandPolicy interface', () => {
    const policy = new GitCommandPolicy();
    expect(policy.isAllowed(req('status'))).toBe(true);
    expect(policy.isAllowed(req('clean', '-x'))).toBe(false);
    expect(policy.check(req('push', '--force'))).toMatchObject({ ok: false });
  });

  it('honors custom allowed remote hosts (GHES)', () => {
    const policy = new GitCommandPolicy({ allowedRemoteHosts: ['git.corp.test'] });
    expect(policy.check(req('remote', 'add', 'x', 'https://git.corp.test/a/b'))).toMatchObject({
      ok: true,
    });
    expect(policy.check(req('remote', 'add', 'x', 'https://github.com/a/b'))).toMatchObject({
      ok: false,
    });
  });
});

describe('revision operands', () => {
  it('allows range and ancestry syntax in log/diff', () => {
    expect(validateCommand(req('diff', 'main..feature'))).toMatchObject({ ok: true });
    expect(validateCommand(req('diff', 'main...feature'))).toMatchObject({ ok: true });
    expect(validateCommand(req('log', 'HEAD~3..HEAD'))).toMatchObject({ ok: true });
    expect(validateCommand(req('log', 'main^2'))).toMatchObject({ ok: true });
    expect(validateCommand(req('checkout', 'main~1'))).toMatchObject({ ok: true });
    expect(validateCommand(req('log', 'a..b/../c'))).toMatchObject({ ok: false });
    expect(validateCommand(req('log', 'main..'))).toMatchObject({ ok: false });
    expect(validateCommand(req('merge', 'main..evil'))).toMatchObject({ ok: false });
  });
});
