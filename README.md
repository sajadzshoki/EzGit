# EZgit — Easy Git

**Learn Git by doing.** EZgit is an interactive Git learning platform:
structured lessons, visualizations, searchable command documentation, and a
real Git terminal in the browser — an educational workspace, **not an IDE**.

> **Phase 0 (Product Foundation) complete.** Monorepo structure, architecture
> documentation, engineering standards, and the design-token foundation are in
> place. Product UI and features start with Phase 1 (pending approval).
> Progress and open decisions: [docs/ROADMAP.md](docs/ROADMAP.md).

## Documentation

Start here: **[docs/MASTER.md](docs/MASTER.md)** — the documentation index,
module map, key decisions, and change playbook.

| Quick links               |                                                                  |
| ------------------------- | ---------------------------------------------------------------- |
| Product requirements      | [docs/PRD.md](docs/PRD.md)                                       |
| Architecture & boundaries | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                     |
| Design tokens             | [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)                   |
| Development standards     | [docs/DEVELOPMENT-GUIDELINES.md](docs/DEVELOPMENT-GUIDELINES.md) |
| Security model            | [docs/SECURITY.md](docs/SECURITY.md)                             |
| Planning source           | [EZgit_Project_Handoff.md](EZgit_Project_Handoff.md)             |

## Repository layout

```text
apps/            web (Nuxt 4) · api (NestJS) · execution-worker — bootstrapped per phase
packages/        shared-types · git-core · learning-engine · ui (tokens) · config
infrastructure/  Docker/compose assets (Phase 3/5)
docs/            Documentation set (start at MASTER.md)
docker-compose.yml   Dev infrastructure: PostgreSQL 16
```

## Prerequisites

- Node.js ≥ 22 (see `.nvmrc`)
- pnpm ≥ 10 (`corepack enable`)
- Docker (for the dev database; sandbox execution comes in Phase 3)

## Getting started

```bash
pnpm install          # install workspace tooling
cp .env.example .env  # dev environment template (no secrets in git)
docker compose up -d  # PostgreSQL for local development
pnpm check            # format check + lint + typecheck + build + tests
```

Application dev servers arrive with their phases (`pnpm dev` per app) — the
apps are documented skeletons until bootstrapped (docs/ROADMAP.md, decision 15).

## Scripts

| Command                       | Purpose                                                |
| ----------------------------- | ------------------------------------------------------ |
| `pnpm check`                  | Full validation: format, lint, typecheck, build, tests |
| `pnpm build`                  | Build all workspace packages                           |
| `pnpm typecheck`              | Type-check every package/app                           |
| `pnpm test`                   | Run all tests (Vitest)                                 |
| `pnpm lint` / `pnpm lint:fix` | ESLint                                                 |
| `pnpm format`                 | Prettier write                                         |

## License

UNLICENSED — private, all rights reserved (license decision pending brand/legal review).
