# EZgit — Security Model

**Status:** Phase 5 hardening complete (command policy, sandboxed execution,
credential brokering, WS auth, rate limiting, security headers, secret
preview blocklist, production config guard). Nothing in this document may be
weakened without a recorded decision in ROADMAP.md.

---

## 1. Threat model (summary)

| Asset                           | Threat                                      | Primary control                                                     |
| ------------------------------- | ------------------------------------------- | ------------------------------------------------------------------- |
| GitHub tokens / App private key | Theft via XSS, logs, leaks, repo commits    | Server-side only, encrypted, redacted, never in tutorial repos      |
| Learner host / platform         | Malicious or accidental command execution   | Isolated containers, argv-only git, no shell, strict limits         |
| Other learners' workspaces      | Cross-tenant access                         | Per-user/per-project containers and credentials                     |
| Tutorial repositories           | Secret contamination, malicious PRs         | No secrets in repos; public-by-design content only                  |
| Database                        | SQLi, credential theft, unauthorized access | Prisma (parameterized), least-privilege DB role, encryption at rest |
| Sessions                        | Hijacking, fixation                         | httpOnly/Secure/SameSite cookies, rotation, expiry                  |

**Trust boundaries:** browser (untrusted) → api (trusted) → worker (semi-
trusted) → sandbox (hostile). The sandbox is treated as fully attacker-
controlled.

## 2. GitHub token protection

- GitHub App private keys and OAuth client secrets exist **only** in the API's
  secret configuration (env/secret store) — never in the web bundle, worker
  images, tutorial repositories, or logs.
- Tokens are encrypted at rest where persisted (GitHubConnection stores
  metadata only; token material lives in a secrets mechanism — DATABASE.md §2).
- All GitHub calls server-side (docs/GITHUB-INTEGRATION.md).
- Log redaction is mandatory for: `Authorization`, `x-access-token` URLs,
  cookies, `set-cookie`, webhook secrets.

**Phase 2 implementation (this is what the code does):** OAuth access tokens
are sealed with AES-256-GCM before persisting (`TokenVault`; key from
`EZGIT_TOKEN_ENCRYPTION_KEY`, never in the DB) and stored only in
`github_connections.encryptedAccessToken`. Sessions persist only the SHA-256
hash of the cookie token (`auth_sessions.tokenHash`). The pino logger redacts
token/cookie/authorization fields. Revocation (disconnect) calls GitHub's
token-revocation endpoint best-effort before local removal.

## 3. Command execution restrictions

- **Never run learner commands on the host machine** — containers only
  ([GIT-ENGINE.md](GIT-ENGINE.md)).
- Structured argv execution only: no shell, no string interpolation, no
  aliases, no user-defined git config (`-c`, `--exec-path`, `--config-env`
  rejected by `CommandPolicy`).
- Only the `git` binary executes; interactive editors/rebase are out of scope
  for v1.
- Every command is policy-checked in the worker regardless of API-side checks
  (defense in depth).

## 4. Container isolation

Per session container with:

- **Limits:** CPU, memory (hard), PIDs, disk quota, wall-clock command timeout,
  idle timeout, max session duration (draft values in GIT-ENGINE.md §4).
- **No privileged mode; no Docker socket mount; no host mounts; no host
  network** — outbound network restricted to GitHub endpoints (allowlist);
  arbitrary outbound access blocked (open decision: exact egress policy).
- Non-root user inside the container; read-only base filesystem where
  possible; tmpfs scratch; dropped capabilities (no `CAP_SYS_ADMIN`, etc.).
- Fresh clone per session; state destroyed on session end; nothing persisted
  between users.
- Secrets (git credentials) injected ephemerally (env/tmpfs), masked in logs,
  revoked at session end.

## 5. Workspace & data isolation

- Every session is scoped to (user, project); containers and credentials are
  never shared across users.
- API authorization checks ownership on every project/session/progress call
  (IDOR prevention — object-level authz tests required).
- Public tutorial repositories are public **by product decision** — never put
  anything in them that assumes privacy (user emails, tokens, private notes).

## 6. Secrets management

| Environment | Mechanism                                                                                                                                     |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Local dev   | `.env` files (gitignored) copied from `.env.example`                                                                                          |
| CI          | GitHub Actions secrets (ephemeral, masked outputs)                                                                                            |
| Production  | Environment injection via the platform secret store; `.env.production.example` documents every variable and generator (docs/DEPLOYMENT.md §8) |

Rules: never commit `.env`; never echo secrets in logs/errors; rotate on
leak suspicion; `.env.example` contains placeholders only; secret scanning
(gitleaks or GH secret scanning) enabled in CI (Phase 5, recommended earlier).

## 7. Web application security (Phase 1/2 requirements)

- XSS: framework escaping + strict CSP (no `unsafe-eval`; xterm.js inline
  styles reviewed); terminal output rendered as text, not HTML.
- CSRF: SameSite cookies + origin checks on state-changing routes.
- Rate limiting on auth, project creation, and command dispatch endpoints.
- Dependency hygiene: lockfile committed; `pnpm audit` in CI; no postinstall
  scripts from untrusted packages (pnpm 10 default).
- Security headers: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`.

**Phase 2 implementation:** OAuth `state` is an HMAC-signed double-submit
cookie (10-minute TTL) validated on callback; state-changing API routes reject
requests without a matching `Origin`/`Referer` (`WEB_ORIGIN` allowlist);
session cookies are httpOnly + SameSite=Lax (+ Secure outside development);
`GET /auth/session` is a safe public probe; every protected route runs the
session guard.

**Phase 5 implementation:** per-IP token-bucket rate limiting on every route
(baseline 300/min; stricter budgets on auth 20/min, project creation 10/min,
command dispatch 120/min, learning 60/min) plus a per-connection command
throttle on the terminal WebSocket (`RATE_LIMITED` envelope with
`Retry-After`). The limiter is per-instance by design (single-node MVP);
replace the `RateLimiter` seam with a shared store when scaling out. Security
response headers on every API response: `X-Content-Type-Options`,
`X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`
(`default-src 'none'`), `Cache-Control: no-store`, COOP/CORP,
`Permissions-Policy`, and HSTS in production. File previews block secret
patterns (`.env*`, private keys, credential stores — worker-side, defense in
depth). `assertProductionSecrets` refuses dev-default worker tokens in
production. Expired auth sessions are pruned automatically.

## 8. GitHub repository hygiene (binding)

- **No GitHub credentials or secrets may be stored in public tutorial
  repositories** — no tokens, no private keys, no `.env`, no internal URLs
  with embedded credentials. Includes scaffold commits, seed content, tests,
  and fixtures.
- Pre-commit/CI secret scanning guards accidental additions.

## 9. Security testing requirements

| Phase | Test                                                                                        | Status                                   |
| ----- | ------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 3     | Sandbox escape suite (path traversal, symlink, procfs, `--exec-path`, fork bombs, OOM/disk) | ✅ command policy + local-sandbox suites |
| 3     | Command policy unit matrix (injection attempts)                                             | ✅ `command-policy.spec.ts` (28 rules)   |
| 5     | Object-level authz (IDOR) test matrix                                                       | ✅ `journeys.integration.spec.ts`        |
| 5     | Dependency + secret scanning in CI                                                          | ✅ `pnpm audit` + gitleaks jobs          |
| 5     | Rate-limit and brute-force behavior                                                         | ✅ `rate-limit.spec.ts`, WS throttle     |
| 5     | WS authentication matrix (cookie/origin/project)                                            | ✅ `terminal.gateway.spec.ts`            |
| 5     | Secret preview blocklist                                                                    | ✅ `session-manager.spec.ts`             |

## 10. Incident response (baseline)

Leak of GitHub tokens → revoke/rotate immediately, audit access logs, review
tutorial repos for contamination. Sandbox escape suspicion → disable execution
feature flag, preserve artifacts, patch before re-enable. Report security
issues privately to the maintainers (contact channel TBD with brand/deployment
decisions).

## 11. Phase 3 enforcement map

| Requirement                                   | Enforced where                                                                                                                | Test                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| No learner command on the app host            | `DockerSandbox` (prod) / `LocalProcessSandbox` (tests only, real git in temp dirs); API never spawns git                      | `execution-worker/src/local-sandbox.spec.ts`                        |
| No shell execution, argv-only                 | `docker/exec-once.mjs` `spawn('git', args, { shell: false })`; worker `LocalProcessSandbox` same                              | worker specs (argv flows)                                           |
| Server-side command policy                    | `git-core/command-policy.ts` invoked in `SessionManager.runCommand` — client input is never trusted                           | `command-policy.spec.ts` (28), `server.spec.ts` (policy denial 403) |
| Path traversal / `.git` containment           | `isSafeRelativePath`, sandbox `#resolve`/`safeResolve`, file APIs reject `.git`/`.pristine` segments                          | policy spec + `local-sandbox.spec.ts` + `server.spec.ts`            |
| Destructive options blocked                   | per-subcommand deny tables (e.g. `push --force/-f/--mirror/--delete`, `reset`, `clean` subcommand absent)                     | `command-policy.spec.ts`                                            |
| Non-root, no socket, no secrets, caps dropped | Dockerfile `USER ezgit`; `DockerSandbox` `Privileged:false`, `CapDrop:['ALL']`, `no-new-privileges`, no mounts                | review + Phase 5 suite on Docker host                               |
| Resource limits                               | CPU/memory/PIDs at container create; command timeout SIGTERM→SIGKILL in exec-once; idle + max-duration timers                 | `session-manager.spec.ts` (timers/cleanup)                          |
| Credentials ephemeral + redacted              | API decrypts via TokenVault just-in-time; worker injects via env for one process; output scrubbed; wiped on destroy           | `execution.service.spec.ts`                                         |
| Session ownership                             | `findProjectForUser` + registry check + worker-side `userId` check (triple)                                                   | `execution.service.spec.ts`, `server.spec.ts`                       |
| WebSocket hardening                           | session-cookie auth, Origin check (CSWSH), typed frames, malformed input → error event                                        | `terminal.gateway.spec.ts`                                          |
| Reset cannot nuke the remote silently         | `repository` mode requires `confirmRemoteReset: true` (API) + typed confirmation (UI); policy never grants learners `--force` | `session-manager.spec.ts`, `server.spec.ts`                         |
