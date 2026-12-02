# EZgit — Easy Git

**Learn Git by doing.** EZgit is an interactive Git learning platform:
structured bilingual lessons (English/Persian), visualizations, searchable
command documentation, and a **real Git terminal** in the browser — an
educational workspace, **not an IDE**.

> **MVP (Phases 0–5) complete.** See [docs/ROADMAP.md](docs/ROADMAP.md) for
> the phase reports and [docs/MASTER.md](docs/MASTER.md) for the
> documentation index.

## Documentation

Start here: **[docs/MASTER.md](docs/MASTER.md)**.

| Quick links               |                                                                  |
| ------------------------- | ---------------------------------------------------------------- |
| Product requirements      | [docs/PRD.md](docs/PRD.md)                                       |
| Architecture & boundaries | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                     |
| Learning system & content | [docs/LEARNING-SYSTEM.md](docs/LEARNING-SYSTEM.md)               |
| Security model            | [docs/SECURITY.md](docs/SECURITY.md)                             |
| Deployment                | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                         |
| Troubleshooting           | [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)               |
| Development standards     | [docs/DEVELOPMENT-GUIDELINES.md](docs/DEVELOPMENT-GUIDELINES.md) |

## Repository layout

```text
apps/
  web/              Nuxt 4 app (learning workspace, terminal, docs panel)
  api/              NestJS API (auth, GitHub, projects, execution, learning)
  execution-worker/ Isolated git execution service (Docker sandboxes)
packages/
  shared-types/     Cross-service DTOs and error codes
  git-core/         Command policy + execution contracts
  learning-engine/  Content schema, catalog, validation, repo-state parsers
  ui/               Design tokens + base components
  config/           Shared tsconfig/eslint presets
infrastructure/     Production compose + deployment assets
docs/               Documentation set (start at MASTER.md)
docker-compose.yml  Dev infrastructure: PostgreSQL 16
```

## Prerequisites

- Node.js ≥ 22 (`.nvmrc`), pnpm ≥ 10 (`corepack enable`)
- Docker (dev database + execution sandboxes)

## Getting started

```bash
pnpm install          # workspace tooling
cp .env.example .env  # dev environment template (no secrets in git)
docker compose up -d  # PostgreSQL for local development
pnpm check            # format + lint + typecheck + build + tests
pnpm dev              # dev servers (web :3000, api :4000, worker :4100)
```

Set `GITHUB_APP_CLIENT_ID`/`GITHUB_APP_CLIENT_SECRET` in `.env` (GitHub App
or OAuth App — [docs/GITHUB-INTEGRATION.md](docs/GITHUB-INTEGRATION.md)), or
enable `EZGIT_ENABLE_DEV_LOGIN=true` for local sign-in without GitHub.

## Scripts

| Command          | Purpose                                                |
| ---------------- | ------------------------------------------------------ |
| `pnpm check`     | Full validation: format, lint, typecheck, build, tests |
| `pnpm build`     | Build all workspace packages                           |
| `pnpm typecheck` | Type-check every package/app                           |
| `pnpm test`      | Run all test suites                                    |
| `pnpm format`    | Apply Prettier formatting                              |
| `pnpm lint`      | ESLint                                                 |

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs the same `pnpm check` gate
on every push/PR — broken builds never pass.

## Deployment

Production images, compose overlay, environment template and the runbook:
**[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Known limitations (MVP)

See [docs/ROADMAP.md](docs/ROADMAP.md) § Known limitations for the full
list — highlights: single-node rate limiting, non-interactive git only,
Docker-based sandboxes require a Docker host, no offline mode.
