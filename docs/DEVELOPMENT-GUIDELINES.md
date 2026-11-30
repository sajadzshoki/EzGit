# EZgit — Development Guidelines

Engineering standards for all code in this repository. Review checklists and
CI enforce these rules; [MASTER.md](MASTER.md) §7 summarizes the workflow.

---

## 1. General principles

- Inspect existing code/config before replacing it.
- No unnecessary abstractions or premature complexity — build for today's
  requirements with documented extension points (ARCHITECTURE.md §6).
- UI components never own business logic; git logic never lives in UI; GitHub
  calls only in `apps/api`.
- Docs are part of the change: update the relevant `docs/*.md` in the same PR
  as architecture/API/model/token changes.

## 2. Naming conventions

| Kind                | Convention                                                             | Example                               |
| ------------------- | ---------------------------------------------------------------------- | ------------------------------------- |
| Packages/apps       | kebab-case, `@ezgit/*` scope                                           | `@ezgit/shared-types`                 |
| Files               | kebab-case (`.ts`, `.vue` components PascalCase in Phase 1)            | `content-types.ts`, `CommandCard.vue` |
| Types/Classes       | PascalCase                                                             | `AppError`, `LessonDefinition`        |
| Variables/functions | camelCase                                                              | `createSession`                       |
| Constants           | camelCase for values, SCREAMING_SNAKE only for true env-like constants | `supportedLocales`                    |
| CSS custom props    | kebab-case semantic tokens                                             | `--color-accent`                      |
| DB tables/columns   | Prisma PascalCase models, camelCase fields                             | `LessonProgress.completedStepIds`     |
| API routes          | kebab-case REST segments                                               | `/api/v1/lesson-progress`             |
| Branches            | `arena/*` (session), feature branches descriptive                      | `arena/f4168945-ezgit`                |

## 3. TypeScript standards

- `strict` + `noUncheckedIndexedAccess`, `noImplicitOverride`,
  `noImplicitReturns`, `isolatedModules`, `verbatimModuleSyntax`
  (see `packages/config/tsconfig/base.json`) — do not weaken flags.
- ESM (`"type": "module"`) with NodeNext resolution in packages: relative
  imports carry explicit `.js` extensions.
- `import type` for type-only imports; no default exports for libraries.
- No `any` without an inline justification comment; prefer `unknown` + guards.
- Errors: throw `AppError` (or subclasses), never strings (§6).

## 4. Lint & format

- ESLint 9 flat config at the repo root (`eslint.config.mjs`); Prettier for
  formatting (`eslint-config-prettier` disables stylistic rules).
- `pnpm lint` / `pnpm format` before every push; CI runs `pnpm check`.
- `no-console` is a warning: production logging uses the structured logger (§7).

## 5. Environment variables

- `SCREAMING_SNAKE_CASE`; well-known names unprefixed (`DATABASE_URL`,
  `GITHUB_APP_ID`), app-specific names prefixed `EZGIT_`.
- Every app ships a complete `.env.example` with comments; secrets never
  committed (`.env*` gitignored except examples).
- Validate env at boot (fail fast on missing/invalid); typed config object per
  app; never read `process.env` outside the app's config module.
- One variable = one meaning; no implicit defaults for secrets.

## 6. Error handling

- Cross-module errors use `AppError` + stable `ErrorCode`
  (`@ezgit/shared-types`); HTTP responses use the `ApiResult` envelope.
- `message` is developer-facing English; end-user localization keys off `code`
  (LOCALIZATION.md §3).
- `details`/`cause` must never contain secrets. Log the cause, return the code.
- Async boundaries: catch at module edges, wrap unknown errors as
  `INTERNAL_ERROR` with the original as `cause`.
- Expected failures (validation, permission, not-found) are typed errors — not
  logged as `error` level.

## 7. Logging

- Structured JSON logging (pino) from Phase 2 apps on: level, timestamp,
  requestId, userId, sessionId.
- Levels: `error` (actionable failures), `warn` (degraded/retries), `info`
  (lifecycle), `debug` (development detail). No `console.log` in shipped code.
- Mandatory redaction: tokens, `Authorization`, cookies, git credentials,
  webhook secrets. Never log full GitHub API payloads.

## 8. Testing

- Framework: **Vitest** everywhere; tests co-located as `*.spec.ts`; run via
  `pnpm test` (per package) and `pnpm check`.
- Every feature needs a stated testing strategy in its PR: unit for pure
  logic; integration for DB/API/worker boundaries; component tests (Phase 1+);
  e2e for journeys (Phase 5).
- Naming: `describe` = unit under test; `it` = expected behavior sentence.
- No network in unit/integration tests (local fixtures only). No real GitHub
  tokens in tests ever.
- Coverage expectations: business logic (policy, allocation, validation) ≈
  high; generated/config files exempt. Exact gates set in Phase 5.

## 9. Git & PR hygiene

- Commits: imperative mood, scoped prefix optional (`api:`, `docs:`); no
  secrets in history (secret scanning in CI).
- PRs: focused, describe **what/why**, list docs updated, include test plan.
  Phase work lands on its session branch and is pushed per phase.
- Do not start a later phase's work without approval (ROADMAP.md).

## 10. Package/API stability rules

- `@ezgit/shared-types` exports are a contract: renames/removals are breaking —
  coordinate across apps and update docs.
- REST: additive-only within `/v1`; new fields optional with defaults.
- Content schema changes (`learning-engine`) require migration notes for
  existing content files.

## 11. Performance & quality budgets (initial)

- Web: route-level code splitting (Nuxt default), no heavy deps without need;
  terminal render at 60fps for typical output bursts (buffered writes).
- API: p95 < 300ms for CRUD endpoints (excluding GitHub round-trips);
  every GitHub call bounded by timeout + retry policy.
- Workspace root scripts (`pnpm check`) must stay green and fast (< 2 min).
