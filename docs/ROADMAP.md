# EZgit — Roadmap

**Last updated:** 2026-11-30 (Phase 3 implemented).
Work proceeds phase by phase; **each phase requires approval before the next
begins**. Source of scope: [EZgit_Project_Handoff.md](../EZgit_Project_Handoff.md) §8.

---

## Phase status overview

| Phase | Name                                                             | Status                                      |
| ----- | ---------------------------------------------------------------- | ------------------------------------------- |
| 0     | Product Foundation                                               | ✅ **Complete** (2026-11-30) — report below |
| 1     | UI & Design System                                               | ✅ **Complete** (2026-11-30)                |
| 2     | Authentication & GitHub                                          | ✅ **Complete** (2026-11-30) — report below |
| 3     | Git Execution Engine                                             | ✅ **Complete** (2026-11-30) — report below |
| 4     | Git Learning System                                              | ✅ **Complete** (2026-11-30) — report below |
| 5     | Stabilization & MVP Release                                      | ✅ **Complete** (2026-11-30) — report below |
| —     | Post-MVP (AI, gamification, multi-workspace, advanced exercises) | Backlog                                     |

---

## Phase 0 — Product Foundation ✅

**Completed 2026-11-30.** Deliverables:

- ✅ Repository inspected (greenfield; only the handoff document existed).
- ✅ pnpm-workspaces monorepo established: `apps/{web,api,execution-worker}`,
  `packages/{shared-types,git-core,learning-engine,ui,config}` (AD-1…AD-10 in
  [MASTER.md](MASTER.md) §5).
- ✅ TypeScript strict toolchain: shared tsconfig presets, ESLint 9 flat
  config, Prettier, Vitest, `pnpm check` pipeline.
- ✅ Twelve meaningful documents in `docs/` (see MASTER.md §2).
- ✅ Design-token foundation (`@ezgit/ui`): full semantic token set, light +
  dark, RTL/LTR rules, TS↔CSS parity enforced by tests.
- ✅ Shared contracts: domain/API/error types, Git execution contracts,
  learning content schema + conformant example.
- ✅ Dev infrastructure: `docker-compose.yml` (PostgreSQL 16), `.env.example`
  conventions.
- ✅ Validation: install → format → lint → typecheck → build → tests all green.

**Explicitly not done in Phase 0** (per instructions): product UI, framework
installation, business features, real execution.

---

## Phase 1 — UI & Design System ✅ complete

Scope (handoff §8): Reference-B dashboard, Reference-A lesson workspace,
collapsible sidebar, toggleable docs panel, bottom terminal UI (mock output),
light/dark themes on tokens, projects list + New Project (mock data), GitHub
connection UI (mock), level badge + progress, Learn/Visualize/Details tabs,
command categories/search/detail, responsive behavior, reusable components +
UI tests.

**Delivered:** Nuxt 4 app in `apps/web` (Tailwind 4, VueUse, xterm.js,
@nuxtjs/i18n en/fa + RTL); token values calibrated to the reference images
(names unchanged, TS+CSS parity tests green); full mock layer (2 seeded
projects, 5 lessons/3 paths, 25 commands/8 categories, MockGitEngine with
explicit "nothing was sent to GitHub" network stubs); all listed interactions
working; 54 web tests + 8 token tests, `pnpm check` green; screenshots in
`docs/screenshots/phase-1/`. Details: [FRONTEND.md](FRONTEND.md).

**Mandatory (satisfied):** both original UI reference images preserved as
`docs/references/ui/ezgit-dashboard-reference.png` +
`ezgit-learning-workspace-reference.png` and used as the primary visual
source of truth; no IDE/VS Code substitution; no real GitHub/execution
connections (mock-only seams documented for Phase 2/3).

## Phase 2 — Authentication & GitHub ✅ complete

Auth/session decision; GitHub App authorization; onboarding; secure metadata
storage; create public tutorial repos; sequential projects; switch active
project; list/delete with permission handling; API error handling.

**Delivered (2026-11-30):** NestJS API (`apps/api`) with modules auth / users /
github / projects, PostgreSQL + Prisma 7 (`DATABASE.md` §2), server-side
sessions with hashed cookie tokens, GitHub App user-authorization OAuth with
HMAC-validated state, AES-256-GCM token vault, `tutorial-N` sequencing with
collision tombstones (never renumbered), permission-gated deletion with
GitHub-UI fallback, connection lifecycle (connect / info / disconnect /
reconnect detection), onboarding UX for users without GitHub, and the Phase 1
UI rewired to real API data with loading/empty/error/authorization states.
Authorization-model comparison: GITHUB-INTEGRATION.md §2.1. Tests: 59 API
(unit + HTTP integration, GitHub mocked) + 70 web (mock repositories) — no
real credentials. Dev conveniences: `EZGIT_ENABLE_DEV_LOGIN` (dev-only).

## Phase 3 — Git Execution Engine — ✅ implemented

Isolated execution worker; container lifecycle + limits; clone/push/sync;
Git CLI; xterm.js over WebSocket; streaming; sessions/reconnect; reset/
snapshot; isolation security validation.

**Delivered:** `@ezgit/git-core` command policy (15 subcommands, contextual
flags, revision/path/URL validation, 28 tests); execution worker
(`exec-once.mjs` argv-only executor, `DockerSandbox` + `LocalProcessSandbox`
real-git fixtures, SessionManager with quotas/ring buffer/timers/reset);
API execution module (ownership-checked registry, TokenVault credential
brokering, raw-ws `/ws/terminal` relay); web terminal + Project Files tab;
reset comparison + decision (GIT-ENGINE.md §8). Tests: 28 git-core + 25
worker (real git) + 72 API + 77 web. **Note:** Docker itself is not available
in the agent sandbox — `DockerSandbox` needs validation on a Docker-enabled
host (GIT-ENGINE.md §11.2).

## Phase 4 — Git Learning System — ✅ implemented

Command catalog + documentation; learning paths by level; lesson content and
steps; lesson↔terminal connection; exercise validation; progress persistence;
visualizations. (Playground remains a Phase-5 polish item; AI features and the
full gamification system are explicitly out of scope.)

Implemented per LEARNING-SYSTEM.md:

- **Content is data** (§2): 32 bilingual lessons (beginner 10 / intermediate 11
  / advanced 11) + 24 command docs in `packages/learning-engine/content/catalog/`;
  `catalog.ts` loads + validates structure and referential integrity.
- **Lesson model** (§4): title, intro, objectives, explanation, when-to-use,
  syntax, examples (runnable), guided steps, exercises with validation
  criteria, related commands, common mistakes — rendered in the Learn tab of
  the approved workspace.
- **Level onboarding** (§2): `learning_profiles` + level modal; recommendation
  only — never restricts access (task §2).
- **Command reference** (§3): search, 8 categories, details with copy + **run
  through the real engine**, common errors, risk warnings, related-command
  navigation and related lessons.
- **Exercise validation** (§6): real repository-state checks
  (`ValidationCheck` union evaluated server-side against a live
  `RepoStateSnapshot`) — pass/fail per check, persisted in `lesson_progress`.
- **Visualizations** (§7): commit timeline, branches, staging area, working
  directory, untracked files, files, remotes/stash/tags, HEAD — from real
  engine output only.
- **Progress** (§6): per (user, lesson, project), resumable, independent of
  terminal sessions; `ProgressEventBus` is the gamification extension point.

Tests: learning-engine content/validation/parsing suites (20) + API learning
service suite (10) + web store/component suites; `pnpm check` green (240
tests across 7 packages).

## Phase 5 — Stabilization & MVP Release — ✅ implemented

E2E/integration tests; execution security testing; multi-user/session tests;
GitHub rate-limit handling; reset/delete validation; logging/monitoring;
deployment docs; UX/accessibility review; production readiness review.

**Audit:** docs/PHASE5-AUDIT.md (full findings + dispositions). Highlights:

- **Security hardening (H-1..H-3, M-1, M-5):** per-IP/per-route rate
  limiting + WS command throttle; security response headers (CSP/HSTS/
  nosniff/frame-deny/referrer); production config guard (dev worker token
  refused); object-level authorization on learning writes; secret-pattern
  blocklist on file previews. Expired sessions pruned (M-2).
- **Bug found & fixed by journey tests:** soft-deleted projects were still
  readable via `findProjectForUser` — now filtered (`status != deleted`).
- **E2E journeys (API level):** onboarding → level → tutorial-1; learning →
  exercise validated against repository state → persisted progress; project
  sequencing/soft-delete/no-reuse; **multi-user IDOR matrix**; WS auth matrix
  (cookie/origin/project); rate-limit behavior; security headers.
- **Deployment (M-6):** Dockerfiles for web/api/worker, production compose
  overlay (`infrastructure/docker-compose.prod.yml`), `.env.production
.example`, docs/DEPLOYMENT.md + docs/TROUBLESHOOTING.md.
- **CI (M-7):** `.github/workflows/ci.yml` — format, lint, typecheck, build,
  tests (`pnpm check` gate) + dependency audit + secret scanning (gitleaks).
- **Reliability (M-4):** graceful API shutdown; structured pino logging with
  redaction (pre-existing) + request-id correlation.
- **UX/A11y (L-2):** skip-to-content link, progressbar ARIA, icon-button
  label audit (clean), focus-visible styles, modal keyboard handling.
- Docs: README rewritten; MASTER/ARCHITECTURE/SECURITY updated.

**MVP acceptance (task §10):** all 12 criteria verified via journey tests +
existing suites. **Not claimed fully production-ready** — see known
limitations below (documented, non-blocking for MVP).

### Known limitations (MVP)

1. **Single-node rate limiting** — in-memory buckets; replace the
   `RateLimiter` seam with a shared store (Redis) before scaling out.
2. **Non-interactive git only** — no editors, interactive rebase, or stdin
   (v1 policy, GIT-ENGINE.md §6).
3. **Docker host required** — `DockerSandbox` needs a Docker socket; full
   container-escape validation must run on a Docker-enabled host
   (GIT-ENGINE.md §11.2). `LocalProcessSandbox` is dev/test only.
4. **No offline mode** — web needs the API; terminal needs the worker.
5. **Reset semantics** — `repository` reset restores the pristine snapshot
   but cannot recover un-pushed local history (by design).
6. **E2E browser automation** — journeys are covered at API + component
   level; Playwright browser journeys are a Phase-5+ hardening item.
7. **Web CSP** uses `unsafe-inline` for the pre-paint theme/locale script and
   xterm.js inline styles (SECURITY.md §7 review); nonce-based CSP is future
   work.
8. **No e2e encryption of DB at rest** — delegated to the deployment
   platform (DATABASE.md §1).

---

## Open decisions — require approval before or during the named phase

| #   | Decision                                                                                 | Needed by       | Recommendation (not binding)                                                                       |
| --- | ---------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------- |
| 1   | Auth mechanism (GitHub-only vs. independent accounts)                                    | Phase 2         | ✅ **Resolved:** GitHub-first onboarding; EZgit session separate (GITHUB-INTEGRATION.md §2.2)      |
| 2   | GitHub authorization model (App install vs. user OAuth vs. both)                         | Phase 2         | ✅ **Resolved:** GitHub App + user authorization; comparison in GITHUB-INTEGRATION.md §2.1         |
| 3   | Tutorial repo ownership (user's personal account?)                                       | Phase 2         | ✅ **Resolved:** user-owned public repos (task mandate; installation model would change ownership) |
| 4   | `tutorial-N` name-collision policy                                                       | Phase 2         | ✅ **Resolved:** skip to next free number + `name_skipped` notice (DATABASE.md §4)                 |
| 5   | Reset semantics (`container`/`workspace`/`repository`)                                   | Phase 3         | `workspace` default; `repository` behind strong confirm                                            |
| 6   | Terminal command scope policy (allowlist depth, stdin/TTY)                               | Phase 3         | Non-interactive git only in v1                                                                     |
| 7   | Network egress policy for sandboxes                                                      | Phase 3         | GitHub allowlist only                                                                              |
| 8   | Session quotas (idle/max duration/concurrency)                                           | Phase 3         | Draft table in GIT-ENGINE.md §4                                                                    |
| 9   | Persistence of terminal state across logout                                              | Phase 3         | Session-bound; not persisted                                                                       |
| 10  | Final curriculum for the three levels                                                    | Phase 4         | Handoff §10 draft                                                                                  |
| 11  | Persian content: translated vs. independently authored                                   | Phase 4         | Translate structure, native examples allowed                                                       |
| 12  | Deployment/hosting, secrets management, monitoring                                       | Phase 5         | TBD                                                                                                |
| 13  | Final DB entities after auth/execution flows specified                                   | Phase 2         | ✅ **Resolved:** DATABASE.md §2 (6 tables; no unnecessary tables)                                  |
| 14  | Brand/legal: domain, trademark, handles for "EZgit"                                      | Pre-launch      | Verify before public announcement                                                                  |
| 15  | **Phase 0 addendum:** framework bootstrap timing (apps are skeletons)                    | Phase 1 kickoff | Bootstrap Nuxt in Phase 1; NestJS in Phase 2; worker in Phase 3 (AD-10)                            |
| 16  | **Phase 0 addendum:** token hues vs. UI reference images (images unavailable in Phase 0) | Phase 1 kickoff | Tune semantic token values to match references; names stay                                         |

## Change log

- **2026-11-30** — Phase 2 completed; decisions 1–4, 13 resolved and
  documented (GITHUB-INTEGRATION.md §2, DATABASE.md §2/§4); Phase 1 status
  corrected to complete.
- **2026-11-30** — Phase 0 completed; roadmap statuses updated; decisions 15–16
  added from Phase 0 execution.
