# EZgit execution worker (docs/DEPLOYMENT.md). Runs on the Docker host that
# also mounts /var/run/docker.sock (it provisions sandbox containers).
# Build from the repo root:
#   docker build -f apps/execution-worker/Dockerfile -t ezgit-worker:latest .
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS build
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages ./packages
COPY apps/execution-worker ./apps/execution-worker
RUN pnpm install --frozen-lockfile --filter @ezgit/execution-worker... \
  && pnpm --filter @ezgit/shared-types build \
  && pnpm --filter @ezgit/git-core build \
  && pnpm --filter @ezgit/execution-worker build

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo /repo
USER node
EXPOSE 4100
CMD ["node", "apps/execution-worker/dist/main.js"]
