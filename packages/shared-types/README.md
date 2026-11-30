# @ezgit/shared-types

Shared TypeScript contracts for the EZgit platform. Everything that crosses a
module boundary (web ↔ api ↔ execution-worker) is typed here so that modules
stay decoupled from each other's internals.

## Responsibilities

- **Platform types** (`platform.ts`): locale, theme, direction, user level.
- **Domain types** (`domain.ts`): users, GitHub connection metadata, workspaces,
  projects.
- **Learning progress** (`learning.ts`): user-facing progress records
  (the static lesson/command _content_ schema lives in `@ezgit/learning-engine`).
- **API contracts** (`api.ts`): success/failure envelopes and pagination.
- **Error model** (`errors.ts`): stable `ErrorCode`s and the `AppError` class.

## Rules

- Types only — this package must never import from other workspace packages
  and must never contain business logic or I/O.
- Every type that crosses an API or WebSocket boundary belongs here (or in
  `@ezgit/git-core` for execution contracts — see docs/ARCHITECTURE.md).
- Renaming or removing an exported type is a breaking change: update
  `docs/DATABASE.md` / `docs/ARCHITECTURE.md` consumers and note it in the PR.

## Usage

```ts
import type { Project, ApiResult } from '@ezgit/shared-types';
import { AppError, isAppError } from '@ezgit/shared-types';
```
