# @ezgit/web

The EZgit web application: **Nuxt 4 + Vue 3 + TypeScript + Tailwind CSS**,
with VueUse where useful and xterm.js for the terminal panel (Phase 3).

> **Status: Phase 0 skeleton.** No framework is installed yet and no product UI
> exists. `src/index.ts` is a placeholder that keeps monorepo checks uniform.

## Phase 1 bootstrap plan

1. Scaffold Nuxt 4 into this directory (`pnpm dlx nuxi init`), keeping the
   workspace package name `@ezgit/web` and `private: true`.
2. Install Tailwind CSS and map the semantic design tokens from
   `@ezgit/ui/styles/tokens.css` into the Tailwind theme (see
   docs/DESIGN-SYSTEM.md §Tailwind mapping).
3. Install `@nuxtjs/i18n` (en/fa, RTL switching — docs/LOCALIZATION.md) and
   `@vueuse/core`.
4. Global styles import `@ezgit/ui/styles/tokens.css`; components use
   semantic tokens only.
5. Replace `tsconfig.json` with the Nuxt-generated config, extending
   `packages/config/tsconfig/base.json` strictness settings.

## Architecture rules (docs/ARCHITECTURE.md)

- No business logic in components: state via composables/stores, mutations via
  the API client, Git execution only through the backend WebSocket relay.
- Never import from `apps/api` or `apps/execution-worker` — only from
  `@ezgit/*` packages and the HTTP/WS API.
- Layout follows the two authoritative UI reference images (attached to the
  Phase 1 prompt): learning dashboard + lesson workspace. **This is not a VS
  Code clone** — no IDE file explorers or editor panels.
