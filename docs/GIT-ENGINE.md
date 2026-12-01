# EZgit — Git Execution Engine

**Module:** `packages/git-core` (contracts + command policy) +
`apps/execution-worker` (implementation) + `apps/api` execution module
(WS relay). **Status:** Phase 3 implemented (see §8–§8.2 for decisions).

---

## 1. Goals

- Run **real Git CLI** commands per learner, per project, in isolation.
- Stream stdout/stderr to the browser terminal (xterm.js) in real time.
- Keep the engine **UI-independent** and portable (contracts in `@ezgit/git-core`).
- Make mistakes recoverable: session reset, project reset, snapshot restore.
- Enforce resource and command limits centrally (docs/SECURITY.md).

## 2. Execution model

```text
One Session = one container = one project's working clone for one user.
createSession → provision container → clone repo → status 'ready'
runCommand   → policy check → spawn `git <args>` (no shell) → stream → exit
resetSession → discard/rebuild per ResetMode
destroySession → kill container, wipe state, revoke credentials
```

- **Commands are argv arrays** (`['commit', '-m', 'wip']`), never shell
  strings. The worker spawns the `git` binary directly — no `sh -c`, ever.
- Only the `git` binary is executable (policy); learners cannot run arbitrary
  programs inside the sandbox.
- Each project has independent git state, branches, history, and session.

## 3. Session lifecycle

| Status         | Meaning                          | Transitions                    |
| -------------- | -------------------------------- | ------------------------------ |
| `provisioning` | Container starting, repo cloning | → `ready` / `error`            |
| `ready`        | Accepts commands                 | → `busy` / `stopped` / `error` |
| `busy`         | Command executing                | → `ready` / `error`            |
| `stopped`      | Idle-timeout or destroyed        | terminal state                 |
| `error`        | Provisioning/runtime failure     | → `stopped` (cleanup)          |

- **Idle timeout** and **max session duration** are enforced by the worker;
  disconnect does not leak containers.
- Reconnect: the API maps a returning user to the live session id; buffered
  output (ring buffer, last N KB) replays on reconnect.
- One active session per project per user; concurrent-session quotas are an
  open decision (ROADMAP.md §Open decisions).

## 4. Limits (enforced in the worker)

| Limit                | Draft value     | Notes                                             |
| -------------------- | --------------- | ------------------------------------------------- |
| CPU                  | 0.5–1 core      | per container                                     |
| Memory               | 256–512 MB      | hard limit, OOM kills the command, not the worker |
| PIDs                 | 64              | fork-bomb protection                              |
| Disk                 | 1–2 GB          | tmpfs/overlay quota                               |
| Idle timeout         | 10–15 min       | container reclaimed                               |
| Max session duration | 60–120 min      | then forced reset                                 |
| Command timeout      | 30–60 s default | per command, clamped                              |
| Output buffer        | 64 KB ring      | replay on reconnect                               |

Final values are an open decision (ROADMAP.md) — tune with load testing (Phase 5).

## 5. Streaming protocol (draft)

Transport: WebSocket, `/ws/terminal` on the API, which relays to/from the
worker over an internal channel. JSON frames (binary framing may replace it if
profiling demands — extension point).

**Server → client** (from `ExecutionEvent`, `@ezgit/git-core`):

```jsonc
{ "type": "output", "sessionId": "…", "stream": "stdout", "data": "…" }
{ "type": "exit",   "sessionId": "…", "commandId": "…", "exitCode": 0, "durationMs": 42 }
{ "type": "error",  "sessionId": "…", "code": "COMMAND_NOT_ALLOWED", "message": "…" }
```

**Client → server:**

```jsonc
{ "type": "run",     "args": ["status"] }           // argv, no 'git' prefix
{ "type": "input",   "data": "…" }                   // reserved: interactive stdin (open decision)
{ "type": "resize",  "cols": 80, "rows": 24 }        // reserved: TTY mode (open decision)
{ "type": "clear" }
```

v1 executes **non-interactive git commands** (stdin closed). Interactive
modes (`git rebase -i`, editors) are explicitly out of scope for v1 and are an
open decision for later.

## 6. Command policy

- Enforced in the worker via `CommandPolicy` (`@ezgit/git-core`): argv[0] must
  be `git`; known-dangerous flags (`--exec-path`, `--config-env`, alias
  expansion, `-c` config injection) are rejected (`COMMAND_NOT_ALLOWED`).
- The policy is data where possible (allowlist/denylist tables), versioned and
  unit-tested in `git-core` (Phase 3).
- Policy errors stream as `error` events with stable codes — never raw stack
  traces.

## 7. Repository state & sync

- Initial state: clone of the project's tutorial repository (public GitHub).
- Sync strategy (draft): pull at session start; push policy is an open
  decision (auto-push after each command vs. explicit "sync" action —
  ROADMAP.md). Recommendation: explicit sync button + auto-push on session end.
- Credentials: short-lived, session-scoped, brokered by the API
  (docs/GITHUB-INTEGRATION.md §Credentials); never persisted in the container.

## 8. Reset & snapshot strategy — decided (Phase 3)

### 8.1 Comparison (required before implementation)

| Strategy                                 | Mechanism                                                                                                      | Speed                       | Local un-pushed work | Remote state                 | Complexity                                          | Failure modes                                                        |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------- | -------------------- | ---------------------------- | --------------------------------------------------- | -------------------------------------------------------------------- |
| **Restore a clean snapshot**             | Keep a pristine clone (`/workspace/.pristine`) captured at provision; reset = wipe working tree + copy it back | Fast (local copy)           | Lost (warned)        | Untouched                    | Low — no host-level snapshot/overlay tooling needed | Snapshot dir corrupted (re-created on next provision)                |
| Recreate the local execution environment | Destroy container + provision a new one, re-clone from GitHub                                                  | Slowest (container + clone) | Lost (warned)        | Untouched                    | Lowest — pure lifecycle reuse                       | Needs GitHub reachable; clone quota                                  |
| Reset the remote GitHub repository       | `git push --force` pristine state (or delete/recreate repo)                                                    | n/a                         | Lost                 | **History rewritten / lost** | Medium; irreversible                                | Cannot be undone; violates "recoverable" unless explicitly confirmed |

### 8.2 Decision

- **Default = `workspace`: clean-snapshot restore** (strategy 1 — fast, fully
  local, never touches the remote). The pre-reset working tree is archived to
  `<sandbox>/reset-backup.tar.gz` first (best-effort), and the UI warns that
  un-pushed work is discarded.
- **`container`:** recreate the sandbox entirely (strategy 2) — used when the
  workspace itself is unrecoverable.
- **`repository`:** force-reset the **remote** (strategy 3) — implemented but
  reachable only through an explicit, strongly-worded confirmation flow
  (API requires `confirmRemoteReset: true`; the UI demands typed confirmation).
  Never runs silently, never by default (PRD J4).
- The command **policy does not apply** to reset operations: they are
  first-class product actions with their own confirmation semantics, not
  learner-submitted commands. Learner `git push --force` remains blocked by
  policy (§6).

## 9. Failure handling

| Failure               | Behavior                                                                        |
| --------------------- | ------------------------------------------------------------------------------- |
| Provisioning timeout  | `error` event, container reaped, retry offered                                  |
| Command timeout       | SIGTERM → SIGKILL; `exit` event with `EXECUTION_TIMEOUT` code                   |
| OOM / disk full       | `error` event `EXECUTION_RESOURCE_LIMIT`; session survives unless unrecoverable |
| Worker crash          | Sessions die; API marks them `stopped`; user can recreate                       |
| Network (GitHub) down | Clone/pull fails with `GITHUB_UPSTREAM_ERROR`; existing sandbox keeps working   |

## 10. Testing requirements (Phase 3)

- Unit: command policy (large matrix incl. injection attempts), argv framing,
  event serialization (`git-core`, no Docker needed).
- Integration: real container lifecycle — clone, commit, branch, merge,
  reset, limits enforcement (CPU/mem/pids/disk/time).
- Security: sandbox-escape attempt suite (path traversal, `--exec-path`,
  symlink tricks, procfs abuse); must run in CI (Phase 5).
- No test may require network beyond a local git fixture remote.

## 11. Environment & Docker development

### 11.1 Worker environment (`apps/execution-worker`)

| Variable                        | Default                 | Purpose                                                                         |
| ------------------------------- | ----------------------- | ------------------------------------------------------------------------------- |
| `EZGIT_WORKER_PORT`             | `4100`                  | Internal HTTP+WS port (never public)                                            |
| `EZGIT_WORKER_TOKEN`            | — (required)            | Shared service token on every internal call                                     |
| `EZGIT_SANDBOX_IMAGE`           | `ezgit-executor:latest` | Learner container image                                                         |
| `EZGIT_SANDBOX_CPU`             | `0.5`                   | CPU quota (Docker nano CPUs)                                                    |
| `EZGIT_SANDBOX_MEMORY_MB`       | `512`                   | Memory + swap cap (bytes × 1MB)                                                 |
| `EZGIT_SANDBOX_PIDS`            | `64`                    | PID limit (fork-bomb guard)                                                     |
| `EZGIT_SANDBOX_NETWORK_MODE`    | `bridge`                | Docker network for learner containers (operators can attach a filtered network) |
| `EZGIT_COMMAND_TIMEOUT_MS`      | `60000`                 | Per-command clamp (1s–10min inside exec-once)                                   |
| `EZGIT_SESSION_IDLE_TIMEOUT_MS` | `900000`                | Idle sweep (15 min)                                                             |
| `EZGIT_SESSION_MAX_DURATION_MS` | `5400000`               | Hard session expiry (90 min)                                                    |
| `EZGIT_MAX_SESSIONS_PER_USER`   | `3`                     | Per-user quota                                                                  |
| `EZGIT_MAX_SESSIONS_TOTAL`      | `20`                    | Global quota (protects the worker host)                                         |

API-side (`apps/api`): `EZGIT_WORKER_URL` (default `http://127.0.0.1:4100`) and
`EZGIT_WORKER_TOKEN` (must match the worker). See `.env.example`.

### 11.2 Local Docker development

```bash
# 1. Build the sandbox image (once, and after Dockerfile changes)
docker build -t ezgit-executor:latest apps/execution-worker/docker

# 2. Start the worker (needs the Docker socket — TRUSTED side only)
EZGIT_WORKER_TOKEN=<same-as-api> pnpm --filter @ezgit/execution-worker dev

# 3. Start API + web as usual
pnpm --filter @ezgit/api dev      # reads EZGIT_WORKER_URL / EZGIT_WORKER_TOKEN
pnpm --filter @ezgit/web dev      # /api and /ws proxy to the API
```

The sandbox image is based on `node:22-alpine` with `git`, `git-lfs`, `tini`
and a non-root `ezgit` user. Learner containers run with `CapDrop: ALL`,
`no-new-privileges`, PID/memory/CPU limits, no docker socket, no mounts, and
no secrets (docs/SECURITY.md §4).

**Note:** this agent sandbox does not run Docker; `DockerSandbox` is exercised
by the port contract + `LocalProcessSandbox` real-git tests (§10). Run the
Docker path on a Docker-enabled host before Phase 5 hardening.

## 12. Implementation map (Phase 3)

| Piece                                                                            | Where                                                                                     |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Wire types (SessionEvent, TerminalClientMessage, FileNode/FilePreview)           | `packages/git-core/src/contracts.ts`                                                      |
| Command policy (15 subcommands, contextual flag rules, revision/path/URL checks) | `packages/git-core/src/command-policy.ts` + spec                                          |
| Container-side executor (argv-only git, NDJSON framing, timeout, credential env) | `apps/execution-worker/docker/exec-once.mjs`                                              |
| Sandbox image                                                                    | `apps/execution-worker/docker/Dockerfile`                                                 |
| Sandbox port + Docker/local implementations                                      | `apps/execution-worker/src/sandbox.port.ts`, `docker-sandbox.ts`, `local-sandbox.ts`      |
| Session manager (quotas, ring buffer, timers, reset, cleanup)                    | `apps/execution-worker/src/session-manager.ts`                                            |
| Internal worker API + WS                                                         | `apps/execution-worker/src/server.ts`                                                     |
| API execution module (ownership, credential brokering, WS relay)                 | `apps/api/src/execution/`                                                                 |
| Web terminal + Project Files                                                     | `apps/web/app/stores/terminal.store.ts`, `project-files.store.ts`, `components/terminal/` |
