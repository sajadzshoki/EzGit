# @ezgit/execution-worker

The isolated Git execution service. Runs **real Git CLI** commands inside
per-session Docker containers and streams output to the browser terminal.

> **Status: Phase 0 skeleton.** The engine does not exist yet; nothing executes
> anywhere in Phase 0–2. Never claim real execution before Phase 3 lands.

## Phase 3 bootstrap plan

1. Implement the `GitExecutor` contract from `@ezgit/git-core`
   (session create/run/reset/destroy + `ExecutionEvent` streaming).
2. One Docker container per session: fresh clone of the project's tutorial
   repository, strict CPU/memory/pids/disk/time limits
   (docs/GIT-ENGINE.md §Limits).
3. Command policy (docs/SECURITY.md §Command execution): argv-only `git`
   invocations, no shell, no host mounts, no Docker socket, no secrets inside
   learner containers.
4. WebSocket streaming of `ExecutionEvent`s relayed through the API.
5. Snapshot/reset strategy per docs/GIT-ENGINE.md §Reset.

## Hard rules (docs/SECURITY.md)

- **Never execute learner commands on the host machine.**
- Git credentials are short-lived and session-scoped; never written to disk
  in the container or logged.
- No GitHub App secrets inside this service — it receives only brokered,
  scoped credentials from the API.
- All limits (idle timeout, max duration, concurrency) are enforced here, not
  by the UI.
