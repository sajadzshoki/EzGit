# EZgit — Master Document

**Product:** EZgit (Easy Git) — learn Git by doing.
**Status:** Phase 5 (Stabilization & MVP Release) complete — MVP ready per docs/ROADMAP.md known limitations.
**Audience of this doc:** developers and AI agents working on the codebase.

`MASTER.md` is the entry point of the documentation set. Read it before
touching code, then read the module documents relevant to your change.

---

## 1. What EZgit is

EZgit is an interactive Git learning platform. Users connect their GitHub
account, get a learning workspace with tutorial repositories (`tutorial-1`,
`tutorial-2`, …), and learn Git by reading structured lessons, visualizing what
commands change, and running **real Git commands** in an integrated browser
terminal backed by an isolated execution engine.

**What EZgit is NOT:**

- NOT an IDE and NOT a VS Code clone — no editor panels, no file explorers.
- NOT a command simulator — the terminal runs real Git CLI (from Phase 3 on).
- NOT a dashboard/analytics product — the landing view is the learning workspace.

## 2. Documentation map

| Document                                               | Contents                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------- |
| [PRD.md](PRD.md)                                       | Product goals/non-goals, personas, core user journeys, functional scope.    |
| [ARCHITECTURE.md](ARCHITECTURE.md)                     | System context, module boundaries, data ownership, API boundaries.          |
| [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md)                   | Token strategy, token catalog, theming, RTL/LTR rules, component standards. |
| [DATABASE.md](DATABASE.md)                             | PostgreSQL/Prisma model draft, entity ownership, migration policy.          |
| [GIT-ENGINE.md](GIT-ENGINE.md)                         | Execution model, session lifecycle, streaming protocol, reset strategies.   |
| [GITHUB-INTEGRATION.md](GITHUB-INTEGRATION.md)         | GitHub App model, auth flows, permissions, repository lifecycle.            |
| [LEARNING-SYSTEM.md](LEARNING-SYSTEM.md)               | Lesson/command content model, learning paths, progress, visualization.      |
| [LOCALIZATION.md](LOCALIZATION.md)                     | English/Persian strategy, RTL, Persian typography, translation workflow.    |
| [SECURITY.md](SECURITY.md)                             | Threat model, token protection, container isolation, command restrictions.  |
| [ROADMAP.md](ROADMAP.md)                               | Phase plan with live status, open decisions, approval gates.                |
| [DEVELOPMENT-GUIDELINES.md](DEVELOPMENT-GUIDELINES.md) | Coding standards, naming, errors, logging, testing, env conventions.        |

Planning source of truth (product decisions, confirmed vs. open):
[EZgit_Project_Handoff.md](../EZgit_Project_Handoff.md).

## 3. Repository map

```text
ezgit/
├── apps/
│   ├── web/                  # Nuxt 4 web app (Phase 1 — see docs/FRONTEND.md)
│   ├── api/                  # NestJS API + GitHub integration (Phase 2 bootstrap)
│   └── execution-worker/     # Isolated Git execution service (Phase 3 bootstrap)
├── packages/
│   ├── shared-types/         # Cross-module contracts: domain, API, errors
│   ├── git-core/             # Git execution engine contracts (UI-independent)
│   ├── learning-engine/      # Learning content schema, catalog + validation engine
│   ├── ui/                   # Design system: semantic tokens (light/dark, RTL)
│   └── config/               # Shared tsconfig presets and tooling config
├── infrastructure/           # Docker/compose assets (Phase 3/5)
├── docs/                     # This documentation set
├── docker-compose.yml        # Dev infrastructure (PostgreSQL)
└── eslint.config.mjs         # Root lint/format/test tooling
```

## 4. Module responsibilities & data ownership

| Module                   | Owns                                                                   | Never does                                       |
| ------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------ |
| `apps/web`               | Rendering, client state, i18n presentation                             | Business logic, GitHub calls, git execution      |
| `apps/api`               | Auth/sessions, PostgreSQL data, GitHub operations, orchestration       | Running git commands itself, rendering           |
| `apps/execution-worker`  | Container lifecycle, real git execution, output streaming              | Persisting user data, holding GitHub App secrets |
| `@ezgit/git-core`        | Execution contracts (`GitExecutor`, events, command policy interfaces) | Docker SDK specifics, HTTP, UI                   |
| `@ezgit/learning-engine` | Content schema, content pipeline, verification rules                   | UI components, persistence                       |
| `@ezgit/shared-types`    | Types crossing module boundaries, error model                          | Logic, I/O, imports from other packages          |
| `@ezgit/ui`              | Design tokens (and Phase 1+ shared components)                         | Business logic, data fetching                    |

Data ownership in one line: **the API owns the database; GitHub owns
repository content; the execution worker owns only ephemeral sandbox state.**

## 5. Key architecture decisions (Phase 0)

| ID    | Decision                                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------- |
| AD-1  | pnpm workspaces monorepo; **no Turborepo** for now (pnpm recursive scripts suffice; revisit if builds slow).        |
| AD-2  | Three apps (web, api, execution-worker) + five packages as in §3; namespaced `@ezgit/*`.                            |
| AD-3  | Git execution engine is UI-independent (`@ezgit/git-core` contracts); UI never executes anything.                   |
| AD-4  | All GitHub API operations server-side; tokens never reach the browser.                                              |
| AD-5  | Learning content is data (JSON/Markdown + `LocalizedText`), never hardcoded in components.                          |
| AD-6  | One semantic token system (`@ezgit/ui`) for light/dark and LTR/RTL; TS source of truth + CSS mirror + parity tests. |
| AD-7  | TypeScript strict + extra flags, ESM/NodeNext for packages, ESLint 9 flat config, Prettier, Vitest.                 |
| AD-8  | PostgreSQL + Prisma (schema finalized in Phase 2 from the draft in DATABASE.md).                                    |
| AD-9  | REST for CRUD, WebSocket for terminal streaming (protocol draft in GIT-ENGINE.md).                                  |
| AD-10 | Frameworks are **not installed in Phase 0** — apps are documented skeletons; bootstrap happens per phase.           |

## 6. Non-negotiable rules

1. **Never execute learner commands on the host.** Isolated containers only.
2. **Never commit secrets** — no GitHub tokens/keys in code, logs, or tutorial
   repositories.
3. **No hardcoded colors/spacing in components** — semantic tokens only.
4. **No business logic in Vue components**; no GitHub calls outside `apps/api`.
5. **Content stays data-driven** — no lesson text inside components.
6. **Docs are part of the change** — architecture/API/model/token changes update
   the relevant document in the same PR.
7. **Work phase by phase** — do not start a later phase without approval
   (see [ROADMAP.md](ROADMAP.md)).

## 7. Change playbook

1. Read this file and the module document(s) for your change area.
2. Inspect existing code/config before replacing anything.
3. Follow [DEVELOPMENT-GUIDELINES.md](DEVELOPMENT-GUIDELINES.md) (naming,
   errors, logging, tests).
4. Run `pnpm check` (format + lint + typecheck + build + tests) before finishing.
5. Update docs affected by the change.

## 8. Phase status

| Phase | Name                        | Status                                       |
| ----- | --------------------------- | -------------------------------------------- |
| 0     | Product Foundation          | ✅ Complete                                  |
| 1     | UI & Design System          | ✅ Complete                                  |
| 2     | Authentication & GitHub     | ✅ Complete                                  |
| 3     | Git Execution Engine        | ✅ Complete                                  |
| 4     | Git Learning System         | ✅ Implemented (LEARNING-SYSTEM.md)          |
| 5     | Stabilization & MVP Release | ✅ Complete (PHASE5-AUDIT.md, DEPLOYMENT.md) |
| 5     | Stabilization & MVP Release | Not started                                  |

Details and open decisions: [ROADMAP.md](ROADMAP.md).
