# EZgit web app (Nuxt 4) — docs/DEPLOYMENT.md.
# Build from the repo root:
#   docker build -f apps/web/Dockerfile -t ezgit-web:latest .
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS build
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN pnpm install --frozen-lockfile --filter @ezgit/web... \
  && pnpm --filter @ezgit/shared-types build \
  && pnpm --filter @ezgit/learning-engine build \
  && pnpm --filter @ezgit/web build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /repo/apps/web/.output ./.output
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
