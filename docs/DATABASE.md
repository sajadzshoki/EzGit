# EZgit — Database

**Engine:** PostgreSQL 16 · **ORM:** Prisma · **Owner:** `apps/api` (the only
service with database access).
**Status:** Phase 0 draft — entities finalize in Phase 2 (auth decision
unblocks users/sessions modeling).

---

## 1. Principles

- The API owns all persistent user data. The execution worker and web app
  never touch the database directly.
- Repository **content** lives in GitHub, never duplicated in the database
  (metadata only).
- Draft model below matches `@ezgit/shared-types` — keep them in sync; shared
  types are the contract, Prisma schema is the storage mapping.
- All ids: UUID v4 (`@db.Uuid`). All timestamps: `timestamptz`, UTC, written by
  the API.

## 2. Entities (Phase 4 — `apps/api/prisma/schema.prisma`)

The authoritative schema lives in `apps/api/prisma/schema.prisma`; migrations
are hand-authored (`0_init`, `1_learning_progress`). Eight tables — no more
(task: no unnecessary tables):

| Table                | Purpose                                             | Key columns / constraints                                                                                                                                             |
| -------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`              | EZgit identity (separate from GitHub authorization) | `id uuid`, `displayName`, `avatarUrl`                                                                                                                                 |
| `auth_sessions`      | Server-side sessions                                | `tokenHash` (sha256 of cookie token, unique), `expiresAt`; `userId → users` CASCADE                                                                                   |
| `github_connections` | GitHub authorization metadata                       | `userId` unique, `githubUserId`, `githubLogin`, `status` (`active/revoked/error`), `encryptedAccessToken` (AES-256-GCM sealed, **never plaintext**), `tokenExpiresAt` |
| `user_preferences`   | UI preferences (task: separate table)               | `userId` unique, `preferredLocale`, `themePreference`, `sidebarCollapsed`, `docsPanelOpen`, `level`, `activeProjectId` (soft ref)                                     |
| `workspaces`         | Learning workspace (1 per user in MVP; N later)     | `userId` unique                                                                                                                                                       |
| `projects`           | LearningProject = `tutorial-N` repository           | `(workspaceId, name)` unique, `sequenceNo`, `status` (`active/deleted/error`), `repoFullName`, `repoUrl`                                                              |
| `lesson_progress`    | Per-user lesson/exercise/step progress              | `(userId, lessonId, projectId)` unique, `status` (`not_started/in_progress/completed`), `completedStepIds[]`, `completedExerciseIds[]`                                |
| `learning_profiles`  | Onboarding level + resume position                  | `userId` unique, `level`, `currentLessonId` (catalog id)                                                                                                              |

Relationships: `users 1—1 auth_sessions *`, `users 1—0..1 github_connections`,
`users 1—0..1 user_preferences`, `users 1—0..1 workspaces`,
`workspaces 1—* projects`, `users 1—* lesson_progress`,
`projects 1—* lesson_progress`, `users 1—0..1 learning_profiles`. All FKs
cascade from `users`/`workspaces`/`projects`.
`user_preferences.activeProjectId` is a soft reference (validated in the API;
no FK — keeps the dependency graph acyclic; projects are soft-deleted anyway).

Extensibility (documented, deliberately NOT modeled yet — task: no unnecessary
tables): gamification (points/achievements/badges — extension points only,
LEARNING-SYSTEM.md §6), multiple workspaces per user (schema already
supports), execution sessions (Phase 3 — ephemeral, Redis-first per
ARCHITECTURE).

Enum values (SQL enums, PascalCase per Prisma convention): `UserLevel`
(beginner/intermediate/advanced), `Locale` (en/fa), `ThemePreference`
(light/dark/system), `GitHubConnectionStatus` (active/revoked/error),
`ProjectStatus` (active/deleted/error), `LessonProgressStatus`
(not_started/in_progress/completed).

## 3. Ownership and access rules

| Entity                 | Written by            | Read by                    |
| ---------------------- | --------------------- | -------------------------- |
| User, GitHubConnection | api (auth module)     | api; web via API DTOs only |
| Workspace, Project     | api (projects module) | api; web via API DTOs      |
| LessonProgress         | api (learning module) | api; web via API DTOs      |
| LearningProfile        | api (learning module) | api; web via API DTOs      |

- DTOs exposed to the web are defined in `@ezgit/shared-types`; database
  shapes never leak directly (no `password`/token fields exist at all here).
- `Project.status = deleted` rows are retained (soft delete) to preserve
  sequence history and progress references; a cleanup job (Phase 5) may purge
  old tombstones.

## 4. Project naming sequence (FR-2) — implemented

- `sequenceNo` is allocated by the backend per workspace: next = max+1 **over
  all rows including tombstones** (`deleted` rows are retained), so a number is
  **never reused** after deletion and existing repositories are never
  renumbered.
- Name = `tutorial-${sequenceNo}`. If the name already exists on GitHub
  (created outside EZgit or leftover), the create attempt records a soft-deleted
  tombstone row (reserving name + number), the sequence advances, and the UI
  receives a `name_skipped` notice (up to 5 attempts, then `CONFLICT`).
- The frontend never computes names; it displays a preview hint and shows the
  name the backend actually assigned (Phase 2 UI contract).

## 5. Migrations and environments

- Prisma Migrate only — never edit applied migrations; add new ones. The
  initial migration (`0_init`) was authored alongside the schema (sandboxed
  build environments cannot download Prisma's schema engine); run
  `pnpm --filter @ezgit/api migrate:dev` in dev to verify/repair drift.
- Prisma 7 layout: `apps/api/prisma.config.ts` holds the Migrate datasource
  URL; the runtime client uses the `pg` driver adapter (`PrismaDatabase`),
  generated by `pnpm --filter @ezgit/api generate`.
- Dev: root `docker-compose.yml` PostgreSQL (`DATABASE_URL` in `.env`).
  Apply schema: `pnpm --filter @ezgit/api migrate:deploy`.
- CI runs `prisma migrate diff` to catch schema drift (Phase 5 hardening).
- No seed script: real users arrive through GitHub OAuth; the dev-only
  `EZGIT_ENABLE_DEV_LOGIN` endpoint creates bare identities for local UI work.
  Lesson content stays in files (`@ezgit/learning-engine`), not DB rows.

## 6. Indexing draft

| Table           | Index                                  | Purpose                     |
| --------------- | -------------------------------------- | --------------------------- |
| Project         | `(workspaceId, status)`                | Sidebar project list        |
| Project         | `(workspaceId, name)` unique           | Name allocation & lookup    |
| LessonProgress  | `(userId, status)`                     | Progress aggregates         |
| LessonProgress  | `(userId, lessonId, projectId)` unique | Idempotent progress upserts |
| LearningProfile | `(userId)` unique                      | Onboarding level + resume   |

## 7. Resolved and deferred decisions

Resolved in Phase 2: auth/session storage = `auth_sessions` table with hashed
cookie tokens (§2); preferences are a separate `user_preferences` table;
tombstoned projects are retained indefinitely in MVP (cleanup job = Phase 5).
Still deferred (ROADMAP.md): `projectId` scoping on progress rows (Phase 4),
audit-log requirements (Phase 5), webhooks (post-MVP).
