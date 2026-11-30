# EZgit — Architecture

**Status:** Phase 0 baseline. Module boundaries are binding; detailed designs
evolve per phase and must update this document.

---

## 1. System context

```text
                        ┌──────────────────────────────────────────┐
   Browser              │                apps/api (NestJS)          │
 ┌────────────┐  HTTPS  │  ┌──────────┐ ┌─────────┐ ┌───────────┐  │
 │  apps/web  │◄───────►│  │  Auth &  │ │ GitHub  │ │ Learning  │  │
 │  (Nuxt 4)  │  WS¹    │  │ Sessions │ │ module  │ │  module   │  │
 └────────────┘         │  └──────────┘ └────┬────┘ └───────────┘  │
                        │        │           │             │        │
                        └────────┼───────────┼─────────────┼────────┘
                                 │ Prisma    │ GitHub API   │ internal API²
                                 ▼           ▼             ▼
                          ┌────────────┐  ┌──────┐  ┌──────────────────┐
                          │ PostgreSQL │  │GitHub│  │ execution-worker │
                          └────────────┘  └──────┘  │   (Phase 3)      │
                                                    │  Docker sandbox  │
                                                    └──────────────────┘
```

¹ Terminal streaming: browser ⇄ api (WebSocket relay) ⇄ execution-worker.
² Private network only; service-to-service auth token; never exposed publicly.

## 2. Module inventory and boundaries

| Module           | Path                       | Responsibility                                                                  | May depend on                                                                             |
| ---------------- | -------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Web app          | `apps/web`                 | Rendering, client state, i18n presentation, xterm.js UI                         | `@ezgit/shared-types`, `@ezgit/ui`, `@ezgit/learning-engine` (types/content), HTTP/WS API |
| API              | `apps/api`                 | Auth/sessions, REST + WS relay, all GitHub operations, DB access, orchestration | `@ezgit/*` packages, PostgreSQL, GitHub API                                               |
| Execution worker | `apps/execution-worker`    | Container lifecycle, real git execution, streaming, limits                      | `@ezgit/git-core`, Docker runtime                                                         |
| Git core         | `packages/git-core`        | Execution contracts + future pure engine logic                                  | `@ezgit/shared-types` (none yet)                                                          |
| Learning engine  | `packages/learning-engine` | Content schema, content pipeline, verification rules                            | `@ezgit/shared-types`                                                                     |
| Shared types     | `packages/shared-types`    | Cross-boundary types, API envelopes, error model                                | _(nothing)_                                                                               |
| UI               | `packages/ui`              | Design tokens; shared components (Phase 1+)                                     | _(nothing)_                                                                               |
| Config           | `packages/config`          | tsconfig/tooling presets                                                        | _(nothing)_                                                                               |

### Dependency rules (enforced by review; tooling optional later)

- `packages/shared-types` is the innermost layer: zero workspace imports.
- `packages/git-core` never imports apps, UI, or frameworks — engine code must
  stay portable and unit-testable without Docker/NestJS/Vue.
- `apps/web` never imports `apps/api` or `apps/execution-worker` internals.
- `apps/execution-worker` never talks to PostgreSQL or GitHub's REST API.
- No circular dependencies between packages; direction is always
  `apps → packages → shared-types`.

## 3. Data ownership

| Data                                       | Owner                      | Store                                           |
| ------------------------------------------ | -------------------------- | ----------------------------------------------- |
| Users, sessions, preferences               | `apps/api`                 | PostgreSQL                                      |
| Workspaces, projects (metadata)            | `apps/api`                 | PostgreSQL                                      |
| GitHub authorization metadata (token refs) | `apps/api`                 | PostgreSQL (encrypted) + secret store (secrets) |
| Tutorial repository content & history      | **GitHub**                 | GitHub repos (public)                           |
| Learning progress                          | `apps/api`                 | PostgreSQL                                      |
| Lesson/command catalog (static)            | `packages/learning-engine` | Repository files (content/)                     |
| Execution sessions, sandbox FS, terminals  | `apps/execution-worker`    | Ephemeral container state                       |
| Design tokens                              | `packages/ui`              | Repository files                                |

**Implication:** losing the database loses progress but never repository
content (GitHub) or lessons (repo files). Losing the execution worker loses
only active sandbox sessions.

## 4. API boundaries

### 4.1 Web ↔ API (public)

- REST over HTTPS, JSON, envelope `ApiResult<T>` (`@ezgit/shared-types`).
  Base path `/api/v1`. Versioning: additive changes only within v1; breaking
  changes create `/api/v2`.
- WebSocket `/ws/terminal` (authenticated): terminal input/output relay,
  protocol framed as `ExecutionEvent` + client messages (draft in
  [GIT-ENGINE.md](GIT-ENGINE.md) §Protocol).
- Auth: session cookie (httpOnly, SameSite) — final mechanism decided in
  Phase 2. Never place GitHub tokens in browser-visible storage.

### 4.2 API ↔ Execution worker (private)

- Internal HTTP for session CRUD + WS/stream for output. Service token
  required. Deployed on a private network; not reachable from the internet.
- Contracts: `GitExecutor`, `SessionInfo`, `ExecutionEvent`
  (`@ezgit/git-core`).

### 4.3 API ↔ GitHub

- All GitHub REST/App calls happen in the API's GitHub module
  ([GITHUB-INTEGRATION.md](GITHUB-INTEGRATION.md)). The worker receives only
  short-lived, session-scoped git credentials brokered by the API.

### 4.4 Terminal data flow

```text
xterm.js → WS input → api (authz, session lookup) → worker → git in sandbox
xterm.js ← WS output ← api (relays ExecutionEvent) ← worker ← stdout/stderr
```

## 5. Architectural cross-cutting concerns

| Concern      | Approach                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Localization | Content `LocalizedText` (en required); UI via `@nuxtjs/i18n`; RTL via `dir` + logical properties ([LOCALIZATION.md](LOCALIZATION.md)) |
| Theming      | `data-theme` attribute + semantic tokens ([DESIGN-SYSTEM.md](DESIGN-SYSTEM.md))                                                       |
| Errors       | `AppError` + `ErrorCode` everywhere; HTTP envelope maps code → status ([DEVELOPMENT-GUIDELINES.md](DEVELOPMENT-GUIDELINES.md))        |
| Logging      | Structured JSON (pino), levels, redaction of secrets                                                                                  |
| Security     | Central model in [SECURITY.md](SECURITY.md); command policy enforced in the worker                                                    |
| Config       | Env vars validated at boot; conventions in DEVELOPMENT-GUIDELINES.md                                                                  |

## 6. Extension points (designed, not built)

| Future capability           | Extension point                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------- |
| New git commands in catalog | Add content entries (data) + optional policy update — no UI change                        |
| New difficulty level / path | `LearningPath.level` union + content files                                                |
| Achievements / points       | New table + API module; progress events already tracked per step                          |
| AI tutor                    | Pluggable "assistant" module behind the same lesson/step APIs; no AI deps before approval |
| Multiple workspaces         | `Workspace` is already per-user and 1:N-ready                                             |
| New locales                 | `Locale` union + content `LocalizedText` keys + `[data-locale]` fonts                     |
| Alternative visualizations  | `VisualizationSpec.kind` union; renderer registry in Phase 4                              |

## 7. Runtime topology (target)

| Process          | Dev                  | Production (Phase 5 decides hosting) |
| ---------------- | -------------------- | ------------------------------------ |
| web              | `pnpm dev` :3000     | Node/Nitro container                 |
| api              | `pnpm dev` :4000     | Node container                       |
| execution-worker | Phase 3 :4100        | Privileged-separated container host  |
| postgres         | docker-compose :5432 | Managed PostgreSQL                   |

## 8. Testing architecture

| Layer                                    | Tool                                         | Scope                        |
| ---------------------------------------- | -------------------------------------------- | ---------------------------- |
| Packages (pure logic, tokens, contracts) | Vitest                                       | Unit                         |
| API modules                              | Vitest + test DB (testcontainers or compose) | Unit + integration           |
| Worker sandbox                           | Vitest + Docker fixtures                     | Integration + security tests |
| Web components                           | Vitest + Vue Test Utils (Phase 1)            | Component                    |
| End-to-end                               | Playwright (Phase 5)                         | Journeys J1–J5               |

Details: [DEVELOPMENT-GUIDELINES.md](DEVELOPMENT-GUIDELINES.md) §Testing.

## 9. Technology decisions (Phase 0 validation)

| Area        | Choice                                             | Rationale                                                     |
| ----------- | -------------------------------------------------- | ------------------------------------------------------------- |
| Monorepo    | pnpm workspaces                                    | Simple, sufficient; Turborepo deferred (no clear benefit yet) |
| Frontend    | Nuxt 4 + Vue 3 + TS + Tailwind + VueUse + xterm.js | Product decision (handoff §5)                                 |
| Backend     | NestJS + TS + PostgreSQL + Prisma + WS             | Product decision; modular DI fits boundaries                  |
| Execution   | Docker + Git CLI + isolated workers                | Security model requires container isolation                   |
| Integration | GitHub App (preferred)                             | Least-privilege repo permissions                              |
| Tooling     | TS strict, ESLint 9 flat, Prettier, Vitest         | Standard, lean, fast                                          |

Framework installation is intentionally deferred (AD-10): apps are documented
skeletons until their phase bootstraps them.
