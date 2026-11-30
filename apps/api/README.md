# @ezgit/api

The EZgit backend: **NestJS + TypeScript + PostgreSQL + Prisma**, with
WebSocket support for terminal streaming.

> **Status: Phase 0 skeleton.** No framework is installed yet. `src/index.ts`
> is a placeholder that keeps monorepo checks uniform.

## Phase 2 bootstrap plan

1. Scaffold NestJS into this directory (`pnpm dlx @nestjs/cli new`), keeping
   the workspace package name `@ezgit/api`.
2. Add `@prisma/client` + `prisma`, initialize the schema from
   docs/DATABASE.md, and run the first migration against the dev PostgreSQL
   from the root `docker-compose.yml`.
3. Add WebSocket support (`@nestjs/platform-ws` or socket.io — decide in
   Phase 3 with the terminal protocol, docs/GIT-ENGINE.md §Protocol).
4. Configure structured logging (pino) and the `AppError` → HTTP envelope
   interceptor per docs/DEVELOPMENT-GUIDELINES.md.

## Architecture rules (docs/ARCHITECTURE.md)

- **All GitHub operations happen here** (docs/GITHUB-INTEGRATION.md) — GitHub
  tokens and App private keys never reach the browser or the execution worker's
  persistent storage.
- Owns the database and every user record: users, workspaces, projects,
  GitHub connection metadata, learning progress.
- Brokers short-lived git credentials to `apps/execution-worker` per session.
- Internal service boundaries (web ↔ api ↔ execution-worker) are typed in
  `@ezgit/shared-types` and `@ezgit/git-core`.

## Environment

Copy `.env.example` to `.env` (never commit it). Naming conventions:
docs/DEVELOPMENT-GUIDELINES.md §Environment variables.
