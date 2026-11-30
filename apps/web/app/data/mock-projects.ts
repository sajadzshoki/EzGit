/**
 * Mock project seed data (Phase 1 demonstration only — no real GitHub repos).
 * `sequenceNo` is monotonic; deletions never renumber (docs/DATABASE.md §4).
 */

import type { ProjectViewModel } from '~/types';

export const MOCK_PROJECTS: ProjectViewModel[] = [
  {
    id: 'proj-1',
    name: 'tutorial-1',
    sequenceNo: 1,
    repoFullName: 'ezgit-mock/tutorial-1',
    repoUrl: 'https://github.com/ezgit-mock/tutorial-1',
    visibility: 'public',
    status: 'active',
    createdAt: '2026-11-30T10:28:00Z',
    commitCount: 1,
  },
  {
    id: 'proj-2',
    name: 'tutorial-2',
    sequenceNo: 2,
    repoFullName: 'ezgit-mock/tutorial-2',
    repoUrl: 'https://github.com/ezgit-mock/tutorial-2',
    visibility: 'public',
    status: 'active',
    createdAt: '2026-11-30T10:30:00Z',
    commitCount: 0,
  },
];

/** GitHub connection mock state (UI-only; real integration is Phase 2). */
export const MOCK_GITHUB_CONNECTION = {
  connected: true,
  login: 'sajad-dev',
  displayName: 'sajad-dev',
};
