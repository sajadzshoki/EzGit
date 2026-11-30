# @ezgit/git-core

The Git execution engine — **independent of the UI**. This package owns the
contracts for running real Git commands in isolated environments; the concrete
worker implementation lives in `apps/execution-worker` (Phase 3).

## Responsibilities

- Define the execution contract: `GitExecutor`, session lifecycle
  (`CreateSessionRequest`, `SessionInfo`, `ResetRequest`), and stream events
  (`ExecutionEvent`) used by the WebSocket terminal protocol.
- Define `CommandPolicy` — the boundary where command authorization happens.
- Host future pure engine logic (argv validation, output framing, snapshot
  bookkeeping) that must not depend on NestJS, Vue, or Docker SDKs.

## Hard rules (docs/SECURITY.md)

- Never execute commands on the host machine — only inside isolated containers.
- Commands are structured argv (`['commit', '-m', 'wip']`), never shell strings.
- Only the `git` binary runs; the engine never invokes a shell.
- Git credentials are short-lived, session-scoped, and never persisted.

## Dependency direction

```text
apps/web ──(types only)──▶ @ezgit/git-core ◀── apps/api ──▶ apps/execution-worker
```

`@ezgit/git-core` must never import from `apps/*` or from UI packages, and the
web app may only use its types to render the terminal — never to execute.
