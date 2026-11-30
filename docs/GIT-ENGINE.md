# EZgit — Git Execution Engine

**Module:** `packages/git-core` (contracts) + `apps/execution-worker`
(implementation, Phase 3).
**Status:** Phase 0 defines the model and contracts; **no execution exists
yet**. Mock terminal UI (Phase 1) must not claim real execution.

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

## 8. Reset & snapshot strategy (candidates — decision needed)

| Mode (`ResetMode`) | Effect                                              | Destructive?                  |
| ------------------ | --------------------------------------------------- | ----------------------------- |
| `container`        | Recreate sandbox; remote untouched                  | No                            |
| `workspace`        | Re-clone from GitHub (discard local drift)          | Local only                    |
| `repository`       | Force-reset remote to initial state / recreate repo | **Yes — remote history lost** |

Product requirement (PRD J4): reset is recoverable where possible; destructive
effects must be explained and confirmed. Recommendation: `workspace` as the
default "reset my practice project" action; `repository` behind a strongly
worded confirm. Final semantics: open decision (ROADMAP.md).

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
