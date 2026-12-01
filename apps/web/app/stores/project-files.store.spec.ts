/**
 * Project Files store tests — tree loading, preview selection, refresh.
 */
import { describe, expect, it } from 'vitest';

import type { ExecutionRepository, TerminalConnection } from '~/repositories/execution.repository';
import { createProjectFilesStore } from '~/stores/project-files.store';

function fakeRepository() {
  let failList = false;
  const reads: string[] = [];
  const repository: ExecutionRepository = {
    openTerminal(): TerminalConnection {
      return { sendRun: () => undefined, sendClear: () => undefined, close: () => undefined };
    },
    async reset() {
      throw new Error('unused');
    },
    async listFiles() {
      if (failList) throw new Error('session unavailable');
      return [
        { name: 'README.md', path: 'README.md', type: 'file', size: 12 },
        { name: 'lessons', path: 'lessons', type: 'dir' },
      ];
    },
    async readFile(_p, path) {
      reads.push(path);
      return { path, content: '# hi', truncated: false };
    },
    async runCommand() {
      return { commandId: 'c', exitCode: 0, durationMs: 1 };
    },
  };
  return {
    repository,
    reads,
    failNextList() {
      failList = true;
    },
  };
}

describe('createProjectFilesStore', () => {
  it('loads the sandbox file tree for a project', async () => {
    const fake = fakeRepository();
    const store = createProjectFilesStore(fake.repository);
    await store.load('proj-1');
    expect(store.state.nodes.map((n) => n.name)).toEqual(['README.md', 'lessons']);
    expect(store.state.error).toBeNull();
  });

  it('selects a file and loads its preview', async () => {
    const fake = fakeRepository();
    const store = createProjectFilesStore(fake.repository);
    await store.load('proj-1');
    await store.select('README.md');
    expect(fake.reads).toEqual(['README.md']);
    expect(store.state.preview?.content).toBe('# hi');
  });

  it('refreshes the tree and the selected preview', async () => {
    const fake = fakeRepository();
    const store = createProjectFilesStore(fake.repository);
    await store.load('proj-1');
    await store.select('README.md');
    await store.refresh();
    expect(fake.reads).toEqual(['README.md', 'README.md']);
    expect(store.state.nodes).toHaveLength(2);
  });

  it('surfaces load errors without crashing', async () => {
    const fake = fakeRepository();
    const store = createProjectFilesStore(fake.repository);
    fake.failNextList();
    await store.load('proj-1');
    expect(store.state.error).toBe('session unavailable');
    expect(store.state.nodes).toEqual([]);
  });
});
