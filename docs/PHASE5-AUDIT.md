# EZgit — Phase 5 Application Audit

**Date:** 2026-11-30 · **Scope:** full application (web, api, execution-worker,
packages, database, Docker, docs) ahead of the first stable MVP release.
Findings are ordered by severity. "Fix in Phase 5" entries are tracked to
completion in ROADMAP.md; residual limitations are listed in §Known limits.

---

## 1. Method

- Line-level review of security-boundary code: `apps/api/src/{auth,common,
execution,github,config}`, `apps/execution-worker/src/*`,
  `packages/git-core/src/command-policy.ts`.
- Review of the data layer (Prisma schema, migrations, Database port), the
  learning pipeline, localization and design-system usage.
- Test-suite review (240 tests at entry) + manual journey rehearsal against
  the dev servers.
- Docs cross-check (SECURITY.md promises vs implementation).

## 2. Findings

### Critical / High

| #   | Area     | Finding                                                                                                                                                  | Action                                       |
| --- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| H-1 | Security | **No rate limiting anywhere** (SECURITY.md §7 explicitly "pending Phase 5"): auth, project creation, command dispatch, WS `run` messages can be spammed. | In-memory token-bucket limiter + WS throttle |
| H-2 | Security | **No security headers** on API responses (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, frame-ancestors) — required by SECURITY.md §7.         | Response-header middleware                   |
| H-3 | Security | `EZGIT_WORKER_TOKEN` has a **built-in dev default** in the API env schema; production could boot with a guessable shared secret.                         | Fail fast in production when default is used |

### Medium

| #   | Area               | Finding                                                                                                                                                          | Action                                               |
| --- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| M-1 | Missing validation | `LearningService` step/progress writes accept any `projectId` without ownership check (own rows only, but FK can reference other users' projects).               | `findProjectForUser` before every learning write     |
| M-2 | Reliability        | Expired auth sessions are never pruned from `auth_sessions` (rows linger forever).                                                                               | Prune expired rows on validate + periodic sweep      |
| M-3 | GitHub integration | Rate-limit responses (403/429 + `Retry-After`) map to generic upstream errors; no `RATE_LIMITED` surface for the UI.                                             | Map to `GITHUB_RATE_LIMITED`, honor `Retry-After`    |
| M-4 | Reliability        | API process has no graceful shutdown (worker does): in-flight requests cut, Prisma not disconnected.                                                             | SIGTERM/SIGINT handler                               |
| M-5 | Security           | File preview has **no secret-pattern blocklist** although ARCHITECTURE.md documents "secrets blocked"; `.env`/key files in a workspace are readable via preview. | Deny-list in `readFile` (+ tests)                    |
| M-6 | Deployment         | No Dockerfiles for api/worker services; `infrastructure/README.md` is stale ("Phase 0"); no production compose.                                                  | Service Dockerfiles + compose + docs                 |
| M-7 | CI                 | **No CI at all** — nothing enforces `pnpm check` on push/PR (task §8).                                                                                           | GitHub Actions workflow                              |
| M-8 | Inconsistency      | Docs sidebar Course/Progress tabs read `MOCK_*` fixtures while the product content is the real catalog — mock data ships in the production bundle.               | Point docs tabs at the catalog; keep mocks test-only |

### Low / polish

| #   | Area          | Finding                                                                                                                | Action                                   |
| --- | ------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| L-1 | Docs          | Root `README.md` still says "Phase 0 complete"; worker `index.ts` comment claims Phase 3 will replace it.              | Rewrite README; fix stale comment        |
| L-2 | UX/A11y       | No skip-to-content link; a handful of icon-only buttons lack `aria-label`; `ProgressBar` lacks aria value.             | Targeted a11y pass (no redesign)         |
| L-3 | Performance   | Docs pages bundle mock catalogs; `mock-git-engine` fixture data ships in the app (used only as terminal fallback).     | Trim to test-only usage where possible   |
| L-4 | Reliability   | Worker API error shape differs from API envelope (`{error:{...}}` vs `ApiResult`) — fine internally, but undocumented. | Document internal envelope               |
| L-5 | Observability | Structured logging exists (pino, redaction) but no request-id correlation across api → worker.                         | `x-request-id` propagation (best-effort) |

### Verified good (no action)

- **Command policy** (`git-core`): argv-only, subcommand allowlist, denied
  config/exec flags, traversal and control-character rejection, remote-URL
  host allowlist, force-refspec rejection — with a thorough spec (28 rules).
- **Sandbox isolation** (Docker): non-root `ezgit`, `CapDrop: ALL`,
  `no-new-privileges`, tmpfs `noexec`, CPU/memory/PID limits, no socket/host
  mounts, network mode configurable (GitHub-only per GIT-ENGINE).
- **Credential hygiene**: AES-256-GCM sealed tokens (`TokenVault`), SHA-256
  session hashes, output redaction of the live credential, wipe on session
  end, revocation on disconnect.
- **IDOR posture**: `ExecutionService`/`ProjectsService` ownership joins on
  every call; WS upgrade requires session cookie + project param.
- **CSRF posture**: origin middleware on state-changing routes + SameSite
  cookies + WS origin check.
- **DB**: parameterized Prisma, cascading FKs, unique constraints where
  needed, hand-authored migrations.
- **Localization**: `dir`/`lang` set pre-paint, RTL-aware styles, bilingual
  content enforced in CI tests.

## 3. Duplicate logic / architectural notes

- `MockGitEngine` (web) duplicates fixture shapes that `learning-engine`'s
  `RepoStateSnapshot` now models — kept as terminal fallback for offline
  specs; the Visualize tab already uses real snapshots only.
- The category list exists in `mock-commands.ts` and is re-exported by
  `commands.repository.ts` — acceptable single seam, but move to the
  repository module when mocks go test-only (M-8).

## 4. Performance notes

- No measurable bottlenecks in the current scale: bundle is framework +
  xterm.js dominated; API calls are single-round-trip; git operations run in
  the worker with 256 KB output caps; DB queries are indexed lookups.
  Deliberately avoided premature optimization; M-8/L-3 remove dead weight.

## 5. Security posture summary

No critical issues. High issues H-1..H-3 and medium M-1/M-5 are fixed before
release (this phase). Multi-user isolation is covered by object-level
authorization and per-session sandboxes; malicious input is covered by the
command policy spec and enforced again in the worker (defense in depth).
