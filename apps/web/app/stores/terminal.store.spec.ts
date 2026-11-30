import { describe, expect, it } from 'vitest';

import { MockTerminalExecutor } from '~/repositories/execution.repository';
import { createTerminalStore } from './terminal.store';

describe('terminal store', () => {
  it('starts with the welcome banner and mock-mode notice', () => {
    const store = createTerminalStore(new MockTerminalExecutor());
    const texts = store.state.lines.map((l) => l.text);
    expect(texts.some((t) => t.includes('Welcome to EZgit'))).toBe(true);
    expect(texts.some((t) => t.includes('mock terminal'))).toBe(true);
  });

  it('echoes commands and appends engine output', () => {
    const store = createTerminalStore(new MockTerminalExecutor());
    const before = store.state.lines.length;
    store.execute('git status');
    const added = store.state.lines.slice(before);
    expect(added[0]).toMatchObject({ kind: 'command', text: 'git status' });
    expect(added.some((l) => l.kind === 'out' && l.text.includes('On branch main'))).toBe(true);
  });

  it('never reports real remote side effects', () => {
    const store = createTerminalStore(new MockTerminalExecutor());
    store.execute('git push');
    const last = store.state.lines.at(-2);
    expect(last?.kind).toBe('err');
    expect(last?.text).toContain('nothing was sent to GitHub');
  });

  it('clears the log and bumps the clear tick', () => {
    const store = createTerminalStore(new MockTerminalExecutor());
    store.execute('git status');
    const tick = store.state.clearTick;
    store.clear();
    expect(store.state.lines).toHaveLength(0);
    expect(store.state.clearTick).toBe(tick + 1);
  });

  it('resets the sandbox through the executor seam', () => {
    const store = createTerminalStore(new MockTerminalExecutor());
    store.execute('git add .');
    store.execute('git commit -m "x"');
    expect(store.repoState().userCommitCount).toBe(1);
    store.resetProject();
    expect(store.repoState().userCommitCount).toBe(0);
    expect(store.state.lines.at(-1)?.text).toContain('Project reset');
  });

  it('routes the clear command through the engine', () => {
    const store = createTerminalStore(new MockTerminalExecutor());
    store.execute('clear');
    expect(store.state.lines).toHaveLength(0);
    expect(store.state.clearTick).toBe(1);
  });
});
