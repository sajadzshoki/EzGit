# EZgit — Architecture

**Status:** Phase 3 implemented (execution worker + WS relay live). Module boundaries are binding; detailed designs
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
- Auth (Phase 2, implemented): server-side sessions in `auth_sessions`; the
  browser holds only an opaque `ezgit_session` cookie (httpOnly, SameSite=Lax,
  Secure in prod). GitHub OAuth `state` uses an HMAC double-submit cookie.
  GitHub tokens are sealed server-side (TokenVault) and never appear in
  browser-visible storage or API responses.

Phase 2 endpoint map (`apps/api`, all JSON under the `ApiResult<T>` envelope;
redirect endpoints excluded):

| Endpoint                                                   | Auth          | Purpose                                          |
| ---------------------------------------------------------- | ------------- | ------------------------------------------------ |
| `GET /api/v1/health`                                       | public        | Liveness                                         |
| `GET /api/v1/auth/session`                                 | public        | Session probe (always 200)                       |
| `GET /api/v1/auth/github/start`                            | public        | Begin GitHub authorization                       |
| `GET /api/v1/auth/github/callback`                         | public        | OAuth callback → session cookie                  |
| `POST /api/v1/auth/logout`                                 | session       | Sign out                                         |
| `POST /api/v1/auth/dev-login`                              | dev-only flag | Local sign-in without GitHub                     |
| `GET/DELETE /api/v1/github/connection`                     | session       | Connection info / disconnect                     |
| `GET/POST /api/v1/projects`                                | session       | List / create `tutorial-N`                       |
| `GET /api/v1/projects/:id`                                 | session       | Project detail                                   |
| `POST /api/v1/projects/:id/activate`                       | session       | Set active project                               |
| `GET /api/v1/projects/:id/status`                          | session       | Live repository status + permissions             |
| `DELETE /api/v1/projects/:id`                              | session       | Permission-gated repo deletion                   |
| `GET/PATCH /api/v1/users/me/preferences`                   | session       | User preferences                                 |
| `POST /api/v1/projects/:id/execution/commands`             | session       | Run a git command in the sandbox                 |
| `POST /api/v1/projects/:id/execution/reset`                | session       | Reset workspace / repository                     |
| `GET  /api/v1/projects/:id/execution/files`                | session       | File list (`.git`/`.pristine` hidden)            |
| `GET  /api/v1/projects/:id/execution/files/preview`        | session       | File preview (secrets blocked)                   |
| `GET  /api/v1/learning/profile`                            | session       | Progress summary (+ null profile pre-onboarding) |
| `POST /api/v1/learning/profile`                            | session       | Set / change experience level                    |
| `POST /api/v1/learning/lessons/:id/select`                 | session       | Resume position                                  |
| `POST /api/v1/learning/lessons/:id/steps/:stepId`          | session       | Persist step completion                          |
| `POST /api/v1/learning/lessons/:id/exercises/:id/validate` | session       | Validate against real repo state                 |
| `GET  /api/v1/learning/projects/:id/state`                 | session       | Repo snapshot for visualizations                 |

Deployment topology, Docker images, TLS and secrets: docs/DEPLOYMENT.md.
CI (`pnpm check` gate, audit, secret scanning): `.github/workflows/ci.yml`.

API modules (`apps/api/src`): `config` (zod-validated env), `db` (Database
port + Prisma adapter), `auth` (sessions, OAuth, guard), `users`, `github`
(client, TokenVault, connection lifecycle), `projects` (sequence, deletion
policy), `execution` (worker orchestration, WS events, file API), `learning`
(progress, onboarding, repository-state validation), `common` (envelope, error
filter, CSRF origin guard). DI uses explicit tokens (no decorator metadata) so
every TS transform works identically.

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

| Process          | Dev                  | Production (Phase 5 decides hosting)                     |
| ---------------- | -------------------- | -------------------------------------------------------- |
| web              | `pnpm dev` :3000     | Node/Nitro container                                     |
| api              | `pnpm dev` :4000     | Node container                                           |
| execution-worker | Internal :4100       | Privileged-separated container host (service-token auth) |
| postgres         | docker-compose :5432 | Managed PostgreSQL                                       |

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
