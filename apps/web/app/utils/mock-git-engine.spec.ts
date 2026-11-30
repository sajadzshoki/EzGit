import { describe, expect, it } from 'vitest';

import { MockGitEngine } from './mock-git-engine';

function run(engine: MockGitEngine, input: string): string[] {
  const result = engine.execute(input);
  return result.lines.map((l) => l.text);
}

describe('MockGitEngine', () => {
  it('reports untracked files and a clean tree like git status', () => {
    const engine = new MockGitEngine();
    expect(run(engine, 'git status')).toContain('Untracked files:');
    run(engine, 'git add index.html');
    run(engine, 'git commit -m "Initial commit"');
    run(engine, 'git add .');
    run(engine, 'git commit -m "styles"');
    expect(run(engine, 'git status')).toContain('nothing to commit, working tree clean');
  });

  it('stages, commits, and records history', () => {
    const engine = new MockGitEngine();
    run(engine, 'git add index.html');
    const commitOut = run(engine, 'git commit -m "Initial commit"');
    expect(commitOut[0]).toContain('Initial commit');
    expect(engine.state.userCommitCount).toBe(1);
    expect(engine.state.commits).toHaveLength(2);
    const logOut = run(engine, 'git log');
    expect(logOut.some((l) => l.includes('Initial commit'))).toBe(true);
    expect(logOut.some((l) => l.includes('HEAD -> main'))).toBe(true);
  });

  it('refuses to commit with nothing staged', () => {
    const engine = new MockGitEngine();
    expect(run(engine, 'git commit -m "x"')).toContain(
      'nothing added to commit (use "git add" and/or "git commit -a")',
    );
  });

  it('never claims to touch GitHub for network commands', () => {
    const engine = new MockGitEngine();
    for (const command of ['git push', 'git pull', 'git fetch']) {
      const out = run(engine, command);
      expect(out[0]).toContain('mock mode');
      expect(out[0]).toContain('nothing was sent to GitHub');
    }
  });

  it('supports branch lifecycle', () => {
    const engine = new MockGitEngine();
    expect(run(engine, 'git branch')).toEqual(['* main']);
    run(engine, 'git branch feature-login');
    expect(run(engine, 'git switch feature-login')).toContain(
      "Switched to branch 'feature-login' (mock)",
    );
    expect(engine.state.branch).toBe('feature-login');
    expect(run(engine, 'git branch')).toContain('* feature-login');
  });

  it('rejects unknown git subcommands with a git-style error', () => {
    const engine = new MockGitEngine();
    expect(run(engine, 'git warpdrive')[0]).toContain("git: 'warpdrive' is not a git command");
  });

  it('rejects non-git commands', () => {
    const engine = new MockGitEngine();
    expect(run(engine, 'rm -rf /')[0]).toContain('command not supported');
  });

  it('clears via the clear sentinel and resets state', () => {
    const engine = new MockGitEngine();
    expect(engine.execute('clear').clear).toBe(true);
    run(engine, 'git add .');
    run(engine, 'git commit -m "x"');
    expect(engine.state.userCommitCount).toBe(1);
    engine.reset();
    expect(engine.state.userCommitCount).toBe(0);
    expect(engine.state.commits).toHaveLength(1);
  });
});
