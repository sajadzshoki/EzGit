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

## 2. Entity draft (Phase 2 finalizes)

```prisma
// Draft — not yet created in code. See docs/ROADMAP.md (Phase 2).

model User {
  id                String   @id @default(uuid()) @db.Uuid
  displayName       String
  level             UserLevel
  preferredLocale   Locale   @default(en)
  themePreference   ThemePreference @default(system)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  workspace         Workspace?
  githubConnection  GitHubConnection?
  progress          LessonProgress[]
}

model GitHubConnection {
  id             String  @id @default(uuid()) @db.Uuid
  userId         String  @unique @db.Uuid
  user           User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  githubUserId   Int
  githubLogin    String
  installationId Int?
  status         GitHubConnectionStatus @default(active)
  // Token material is NEVER stored here — see docs/SECURITY.md §Secrets.
  connectedAt    DateTime @default(now())
}

model Workspace {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @unique @db.Uuid
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  name      String    @default("My workspace")
  createdAt DateTime  @default(now())
  projects  Project[]
}

model Project {
  id            String   @id @default(uuid()) @db.Uuid
  workspaceId   String   @db.Uuid
  workspace     Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  name          String   // "tutorial-1" — allocated by backend sequence service
  repoFullName  String   // "owner/tutorial-1"
  repoUrl       String
  status        ProjectStatus @default(active)
  sequenceNo    Int      // monotonic per workspace; never reused after delete
  createdAt     DateTime @default(now())
  lastSyncedAt  DateTime?
  progress      LessonProgress[]

  @@unique([workspaceId, name])
  @@index([workspaceId, status])
}

model LessonProgress {
  id               String   @id @default(uuid()) @db.Uuid
  userId           String   @db.Uuid
  user             User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  projectId        String?  @db.Uuid
  project          Project? @relation(fields: [projectId], references: [id], onDelete: SetNull)
  lessonId         String   // content catalog id (@ezgit/learning-engine)
  status           LessonProgressStatus @default(not_started)
  completedStepIds String[]
  updatedAt        DateTime @updatedAt

  @@unique([userId, lessonId, projectId])
  @@index([userId, status])
}

enum UserLevel { beginner intermediate advanced }
enum Locale { en fa }
enum ThemePreference { light dark system }
enum GitHubConnectionStatus { active revoked error }
enum ProjectStatus { active deleted error }
enum LessonProgressStatus { not_started in_progress completed }
```

## 3. Ownership and access rules

| Entity                 | Written by            | Read by                    |
| ---------------------- | --------------------- | -------------------------- |
| User, GitHubConnection | api (auth module)     | api; web via API DTOs only |
| Workspace, Project     | api (projects module) | api; web via API DTOs      |
| LessonProgress         | api (learning module) | api; web via API DTOs      |

- DTOs exposed to the web are defined in `@ezgit/shared-types`; database
  shapes never leak directly (no `password`/token fields exist at all here).
- `Project.status = deleted` rows are retained (soft delete) to preserve
  sequence history and progress references; a cleanup job (Phase 5) may purge
  old tombstones.

## 4. Project naming sequence (FR-2)

- `sequenceNo` is allocated per workspace transactionally
  (`SELECT … FOR UPDATE` or a sequence table): next = max+1, **never reused**
  after deletion.
- Name = `tutorial-${sequenceNo}`. Collision with a pre-existing GitHub repo of
  the same name → surface `PROJECT_NAME_COLLISION` and retry with the next
  number (final policy is an open decision in ROADMAP.md).

## 5. Migrations and environments

- Prisma Migrate only — never edit applied migrations; add new ones.
- Dev: root `docker-compose.yml` PostgreSQL (`DATABASE_URL` in `.env`).
- CI runs `prisma migrate diff` to catch schema drift (Phase 5 hardening).
- Seed data (dev): one demo user + workspace + `tutorial-1`; content catalog is
  files, not rows — no seeding of lessons into the DB.

## 6. Indexing draft

| Table          | Index                                  | Purpose                     |
| -------------- | -------------------------------------- | --------------------------- |
| Project        | `(workspaceId, status)`                | Sidebar project list        |
| Project        | `(workspaceId, name)` unique           | Name allocation & lookup    |
| LessonProgress | `(userId, status)`                     | Progress aggregates         |
| LessonProgress | `(userId, lessonId, projectId)` unique | Idempotent progress upserts |

## 7. Open data-model decisions

Deferred to Phase 2 (see ROADMAP.md): auth/session tables (session store
choice), whether `projectId` on progress is required vs. global per user,
retention policy for tombstoned projects, and audit-log requirements.
