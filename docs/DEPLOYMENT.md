# EZgit — Deployment Guide

**Status:** Phase 5. This guide covers a single-node production deployment
with Docker Compose. Multi-node scaling notes are in §Scaling.

---

## 1. Architecture recap

```text
                    ┌────────────────────────────────────────────┐
 TLS ──► proxy ──►  │ web (Nuxt, :3000)                          │
 (Caddy/nginx)      │ api (NestJS, :4000) ──► worker (:4100)     │
                    │                          │ docker.sock      │
                    │ postgres (:5432)         ▼                  │
                    │                      sandbox containers    │
                    └────────────────────────────────────────────┘
```

- `web` serves the SPA and proxies `/api` + `/ws/terminal` to `api`
  (same-origin in production — set `routeRules` proxy or handle in the edge
  proxy, see §4).
- `api` is the only database writer (docs/ARCHITECTURE.md §4).
- `worker` is internal-only; it provisions per-session sandbox containers
  from the pinned `ezgit-executor` image (docs/GIT-ENGINE.md §2).
- Learner containers run non-root, capability-dropped, with CPU/memory/PID
  limits and (by default) no outbound network (docs/SECURITY.md §4).

## 2. Prerequisites

- Docker host with Compose v2 (Linux, ≥ 4 GB RAM for sandbox headroom).
- A registered **GitHub App** (docs/GITHUB-INTEGRATION.md §2): client id +
  secret required; App id + private key + webhook secret optional (App mode).
- Domain names with TLS certificates (see §TLS).

## 3. Build images

```bash
# From the repository root:
docker build -f apps/web/Dockerfile            -t ezgit-web:latest .
docker build -f apps/api/Dockerfile            -t ezgit-api:latest .
docker build -f apps/execution-worker/Dockerfile -t ezgit-worker:latest .
docker build -t ezgit-executor:latest apps/execution-worker/docker
```

Pin images by digest in shared environments (no `latest` in prod registries —
`infrastructure/README.md`).

## 4. Configure

```bash
cp .env.production.example .env.production   # fill every "change-me"/empty field
```

| Variable                        | Notes                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `WEB_ORIGIN` / `API_PUBLIC_URL` | Public HTTPS origins (CORS, OAuth callback, CSRF origin checks).                                                      |
| `EZGIT_SESSION_SECRET`          | ≥ 32 chars; `openssl rand -base64 48`.                                                                                |
| `EZGIT_TOKEN_ENCRYPTION_KEY`    | base64 of 32 bytes (AES-256-GCM); rotate = re-link GitHub connections.                                                |
| `EZGIT_WORKER_TOKEN`            | Shared api↔worker bearer secret (`openssl rand -hex 32`). The API refuses to boot in production with the dev default. |
| `GITHUB_APP_*`                  | From the GitHub App settings page. Private key: single-line with `\n`.                                                |
| `POSTGRES_PASSWORD`             | Strong, unique per environment.                                                                                       |

**Web → API proxying.** Either route `/api` and `/ws/terminal` to `api:4000`
at the edge proxy, or set the Nuxt `NUXT_PUBLIC_API_BASE`/route rules to the
API origin. Same-origin is strongly preferred (cookies stay first-party).

## 5. Database migrations

Migrations are hand-authored SQL (docs/DATABASE.md §1) and applied in order:

```bash
docker compose -f infrastructure/docker-compose.prod.yml up -d postgres
docker compose -f infrastructure/docker-compose.prod.yml run --rm api \
  sh -c 'for f in apps/api/prisma/migrations/*/migration.sql; do psql "$DATABASE_URL" -f "$f"; done'
```

Alternatively use `prisma migrate deploy` once migration history is recorded.
Never edit applied migrations; add a new numbered directory.

## 6. Start

```bash
docker compose -f infrastructure/docker-compose.prod.yml up -d --build
```

Health checks: `GET /api/v1/health` (public), `GET /internal/health` on the
worker (bearer-protected, internal network only).

## 7. TLS and HTTPS

Terminate TLS at the edge proxy (Caddy, nginx, or a cloud load balancer):

- Redirect all HTTP → HTTPS; enable HSTS (the API also sends
  `Strict-Transport-Security` when `NODE_ENV=production`).
- WebSockets (`/ws/terminal`) must be forwarded with upgrade headers.
- Certificate management: ACME (Let's Encrypt) or the platform's certificate
  store. Keep TLS 1.2+ only.

## 8. Secrets management

- Never bake secrets into images; pass via environment or a secret store
  (Docker secrets, cloud secret manager). `.env.production` must stay
  gitignored (it is).
- The API refuses known-weak production configuration at boot
  (`assertProductionSecrets`).
- Rotation: `EZGIT_TOKEN_ENCRYPTION_KEY` rotation requires users to re-link
  GitHub; session secret rotation signs everyone out — both are acceptable
  break-glass operations.

## 9. Backup strategy

- **PostgreSQL:** nightly `pg_dump` to encrypted storage; test restores
  quarterly. `ezgit-pg-data` volume is the source of truth.
- Tutorial repositories live on users' GitHub accounts (GitHub is their
  backup).
- Execution sandboxes are disposable by design — nothing to back up.

## 10. Logging and monitoring

- API/worker log structured JSON via pino (redacted: tokens, cookies,
  `Authorization`). Ship to your log store (docker log driver, Loki,
  CloudWatch…).
- Monitor: API latency/5xx, worker sandbox create failures, sandbox count vs
  `EZGIT_MAX_SESSIONS_TOTAL`, Postgres connections, GitHub rate-limit
  responses (`GITHUB_RATE_LIMITED` logs).
- Alert on: health-check failures, repeated worker auth failures (token
  mismatch), disk pressure on the Docker host.

## 11. Operational runbook (short)

| Event                   | Action                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| Deploy new version      | Build images → `docker compose up -d --build` (zero-downtime not required for MVP; brief restart ok) |
| Worker restart          | Active sandbox sessions drop; learners reconnect and reset (state is disposable).                    |
| API restart             | In-flight requests drain on SIGTERM; sessions persist in the DB.                                     |
| Disk full (Docker host) | `docker system prune` — abandoned sandboxes are also reaped by idle timers.                          |

## 12. Scaling

Single node is the MVP target. To scale out: move rate limits to a shared
store (the `RateLimiter` seam), put the worker behind a router that pins a
project's session to a node (or share nothing and let sessions be
node-local), and move Postgres to a managed service. None of these change the
API contract.

## 13. CI installation (one-time)

The CI workflow is committed as `infrastructure/ci.yml.template` because the
automation credential used to build this branch cannot write workflow files
(GitHub App `workflows` permission required). A repository admin installs it
with:

```bash
mkdir -p .github/workflows
git mv infrastructure/ci.yml.template .github/workflows/ci.yml
git commit -m "ci: install GitHub Actions workflow"
git push
```

The workflow runs the `pnpm check` gate (format, lint, typecheck, build,
tests), a dependency audit job, and gitleaks secret scanning on every
push/PR.

## 14. Production checklist

- [ ] All `.env.production` values set; dev defaults absent
- [ ] TLS on both origins; HSTS enabled
- [ ] Migrations applied (clean `psql` run)
- [ ] `ezgit-executor` image built and pinned
- [ ] Backups scheduled + restore tested
- [ ] Log shipping + health alerts configured
- [ ] GitHub App configured (callback URL = `API_PUBLIC_URL/api/v1/auth/github/callback`)
- [ ] `EZGIT_ENABLE_DEV_LOGIN` unset/false (it is hard-disabled in production)
