# EZgit — Roadmap

**Last updated:** 2026-11-30 (Phase 0 completed).
Work proceeds phase by phase; **each phase requires approval before the next
begins**. Source of scope: [EZgit_Project_Handoff.md](../EZgit_Project_Handoff.md) §8.

---

## Phase status overview

| Phase | Name                                                             | Status                                      |
| ----- | ---------------------------------------------------------------- | ------------------------------------------- |
| 0     | Product Foundation                                               | ✅ **Complete** (2026-11-30) — report below |
| 1     | UI & Design System                                               | ⏳ Awaiting approval to start               |
| 2     | Authentication & GitHub                                          | Not started                                 |
| 3     | Git Execution Engine                                             | Not started                                 |
| 4     | Git Learning System                                              | Not started                                 |
| 5     | Stabilization & MVP Release                                      | Not started                                 |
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

## Phase 2 — Authentication & GitHub

Auth/session decision; GitHub App authorization; onboarding; secure metadata
storage; create public tutorial repos; sequential projects; switch active
project; list/delete with permission handling; API error handling.

## Phase 3 — Git Execution Engine

Isolated execution worker; container lifecycle + limits; clone/push/sync;
Git CLI; xterm.js over WebSocket; streaming; sessions/reconnect; reset/
snapshot; isolation security validation.

## Phase 4 — Git Learning System

Command catalog + documentation; learning paths by level; lesson content and
steps; lesson↔terminal connection; exercise validation; progress persistence;
visualizations; guided + free-play (Playground).

## Phase 5 — Stabilization & MVP Release

E2E/integration tests; execution security testing; multi-user/session tests;
GitHub rate-limit handling; reset/delete validation; logging/monitoring;
deployment docs; UX/accessibility review; production readiness review.

---

## Open decisions — require approval before or during the named phase

| #   | Decision                                                                                 | Needed by       | Recommendation (not binding)                                            |
| --- | ---------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------- |
| 1   | Auth mechanism (GitHub-only vs. independent accounts)                                    | Phase 2         | GitHub-first onboarding, EZgit session separate                         |
| 2   | GitHub authorization model (App install vs. user OAuth vs. both)                         | Phase 2         | GitHub App with user authorization                                      |
| 3   | Tutorial repo ownership (user's personal account?)                                       | Phase 2         | Yes, user-owned public repos                                            |
| 4   | `tutorial-N` name-collision policy                                                       | Phase 2         | Skip to next free number, surface notice                                |
| 5   | Reset semantics (`container`/`workspace`/`repository`)                                   | Phase 3         | `workspace` default; `repository` behind strong confirm                 |
| 6   | Terminal command scope policy (allowlist depth, stdin/TTY)                               | Phase 3         | Non-interactive git only in v1                                          |
| 7   | Network egress policy for sandboxes                                                      | Phase 3         | GitHub allowlist only                                                   |
| 8   | Session quotas (idle/max duration/concurrency)                                           | Phase 3         | Draft table in GIT-ENGINE.md §4                                         |
| 9   | Persistence of terminal state across logout                                              | Phase 3         | Session-bound; not persisted                                            |
| 10  | Final curriculum for the three levels                                                    | Phase 4         | Handoff §10 draft                                                       |
| 11  | Persian content: translated vs. independently authored                                   | Phase 4         | Translate structure, native examples allowed                            |
| 12  | Deployment/hosting, secrets management, monitoring                                       | Phase 5         | TBD                                                                     |
| 13  | Final DB entities after auth/execution flows specified                                   | Phase 2         | Draft in DATABASE.md as baseline                                        |
| 14  | Brand/legal: domain, trademark, handles for "EZgit"                                      | Pre-launch      | Verify before public announcement                                       |
| 15  | **Phase 0 addendum:** framework bootstrap timing (apps are skeletons)                    | Phase 1 kickoff | Bootstrap Nuxt in Phase 1; NestJS in Phase 2; worker in Phase 3 (AD-10) |
| 16  | **Phase 0 addendum:** token hues vs. UI reference images (images unavailable in Phase 0) | Phase 1 kickoff | Tune semantic token values to match references; names stay              |

## Change log

- **2026-11-30** — Phase 0 completed; roadmap statuses updated; decisions 15–16
  added from Phase 0 execution.
