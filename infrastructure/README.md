# infrastructure

Deployment and container assets for EZgit.

```text
infrastructure/
├── docker/    # Dockerfiles (execution sandbox image, service images) — Phase 3/5
└── compose/   # Non-development compose overlays (staging/prod profiles) — Phase 5
```

> **Status: Phase 5.** Production compose overlay
> (`docker-compose.prod.yml`) + service Dockerfiles live in the app
> directories (`apps/*/Dockerfile`); see docs/DEPLOYMENT.md. Local
> development infrastructure (PostgreSQL) lives in the root
> `docker-compose.yml`.

## Principles (docs/SECURITY.md, docs/ARCHITECTURE.md)

- The execution sandbox image is **minimal and pinned by digest**: git +
  essentials only, non-root user, read-only base filesystem where possible.
- Learner containers never mount the Docker socket, host paths, or secrets.
- Service images are built reproducibly from this repository; no `latest` tags
  in deployed environments.
- Compose overlays here are for shared/preview environments; day-to-day dev
  uses the root compose file and `pnpm dev` processes.
