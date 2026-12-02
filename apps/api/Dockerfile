# EZgit API service (docs/DEPLOYMENT.md).
# Build from the repo root:
#   docker build -f apps/api/Dockerfile -t ezgit-api:latest .
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS build
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN pnpm install --frozen-lockfile --filter @ezgit/api... \
  && pnpm --filter @ezgit/shared-types build \
  && pnpm --filter @ezgit/git-core build \
  && pnpm --filter @ezgit/learning-engine build \
  && pnpm --filter @ezgit/api build

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo /repo
USER node
EXPOSE 4000
CMD ["node", "apps/api/dist/main.js"]
