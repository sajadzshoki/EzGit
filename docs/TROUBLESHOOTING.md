# EZgit — Troubleshooting

Quick diagnosis for the failures we see most often. Security-relevant
symptoms are marked ⚠.

---

## API won't start

| Symptom                                | Cause                                                | Fix                                                                     |
| -------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `Invalid environment configuration: …` | Missing/short secret in env                          | Compare with `.env.production.example`; min lengths are enforced        |
| `Unsafe production configuration: …`   | Dev `EZGIT_WORKER_TOKEN` default in production       | Set a real worker token (both API and worker must agree)                |
| `Can't reach database server`          | Postgres down / wrong `DATABASE_URL`                 | `docker compose ps`, verify credentials, run migrations (DEPLOYMENT §5) |
| 401 on every internal worker call ⚠    | `EZGIT_WORKER_TOKEN` mismatch between api and worker | Set the same token in both services                                     |

## Terminal says "not connected to a sandbox session"

1. Check the worker container is up and healthy (`/internal/health` with the
   bearer token).
2. ⚠ If the WebSocket fails with 401/403: the session cookie is missing or
   the Origin doesn't match `WEB_ORIGIN` (CSWSH protection) — access the app
   from the configured public origin.
3. Command denied with `COMMAND_NOT_ALLOWED`: the git command is outside the
   learner allowlist (docs/GIT-ENGINE.md §6) — expected for `git config -c`,
   interactive rebase, etc.
4. `EXECUTION_SESSION_LIMIT`: idle sessions are capped per user/total
   (`EZGIT_MAX_SESSIONS_PER_USER`); wait or reset the project.

## Learner container fails to create

- `docker.sock` not mounted into the worker → container create fails; fix the
  compose `volumes`.
- `ezgit-executor` image missing → build it (DEPLOYMENT §3) or set
  `EZGIT_SANDBOX_IMAGE`.
- Host out of memory/disk → prune images/containers; sandbox limits are
  `EZGIT_SANDBOX_MEMORY_MB`/`CPU`/`PIDS`.

## GitHub integration

| Symptom                              | Cause                                             | Fix                                                         |
| ------------------------------------ | ------------------------------------------------- | ----------------------------------------------------------- |
| `GITHUB_NOT_CONNECTED`               | User hasn't linked GitHub                         | Re-run onboarding; check `github_connections.status`        |
| `GITHUB_PERMISSION_DENIED` on delete | Token lacks `admin` on the repo                   | The user must own/admin the tutorial repository             |
| ⚠ `GITHUB_RATE_LIMITED`              | GitHub quota exhausted (`Retry-After` in details) | Wait the indicated time; reduce automation on the account   |
| OAuth `state` invalid                | Cookies blocked or >10 min old                    | Allow first-party cookies; retry immediately after redirect |

## Exercises always fail validation

- Validation reads the **real repository state** of the active project — run
  the commands in that project's terminal, not elsewhere.
- If the terminal ran `git reset`/fresh reset, history checks restart from
  the pristine state (docs/GIT-ENGINE.md §8).
- File-content checks read the workspace through the engine; `.env`/key
  files are intentionally unreadable (secret blocklist).

## Localization / RTL

- Persian shows LTR text boxes: check the element isn't marked `dir="ltr"`
  intentionally (commands, code, terminal).
- Locale toggle doesn't stick: cookies must be allowed (locale cookie) or
  `localStorage` must be available.

## WebSockets behind a proxy

Proxies must forward upgrades (`Upgrade`/`Connection` headers) on
`/ws/terminal`. nginx: `proxy_http_version 1.1; proxy_set_header Upgrade
$http_upgrade; proxy_set_header Connection "upgrade";`

## CI failures

- `format:check` → run `pnpm format` locally and commit.
- Typecheck after pulling → rebuild workspace packages (`pnpm build`); stale
  `dist/` d.ts files are the usual culprit.
- Tests hang → a spec leaked a timer/socket; run `pnpm test` with
  `--reporter=verbose` to find the file.

## Getting more detail

API and worker log structured JSON (pino). Search for `reqId`/error `code`.
Never log or paste tokens, cookies, or `EZGIT_*` secret values into issues
(Security policy: docs/SECURITY.md §6).
