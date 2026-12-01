# EZgit — Frontend Architecture (Phase 1)

**Status:** Phase 1 (UI & Design System) implemented — mock-only, no backend.
This document describes the web app as built: structure, components, state,
mock data seams, localization, and how Phase 2/3 plug in without rewrites.

Primary visual source of truth: the two official reference images
(`docs/references/ui/ezgit-dashboard-reference.png`,
`docs/references/ui/ezgit-learning-workspace-reference.png`). The UI follows
them (green accent, workspace composition) — it is **not** an IDE/editor clone.

---

## 1. Stack

| Layer       | Choice                                                       |
| ----------- | ------------------------------------------------------------ |
| Framework   | Nuxt 4.7 (Vue 3.5, SPA-hybrid SSR, `no_prefix` i18n routing) |
| Language    | TypeScript (strict, `vue-tsc` typecheck)                     |
| Styling     | Tailwind CSS 4 (`@tailwindcss/vite`), token-driven           |
| State       | Plain Vue reactive store factories (no Pinia yet)            |
| i18n        | `@nuxtjs/i18n` 10 + `vue-i18n` 11 (en, fa)                   |
| Utilities   | VueUse                                                       |
| Terminal UI | `@xterm/xterm` + `@xterm/addon-fit` (presentation only)      |
| Fonts       | `@fontsource` — Inter, JetBrains Mono, Vazirmatn             |
| Tests       | Vitest 3 + `@vue/test-utils` + `happy-dom`                   |

No backend stack is used in this phase (see `docs/ROADMAP.md` for Phase 2/3).

## 2. Folder structure

```
apps/web/
├── nuxt.config.ts            # Tailwind, i18n (en/fa, RTL), theme bootstrap script
├── vitest.config.ts          # workspace-package aliases + happy-dom environment
├── i18n/locales/en.json      # complete English catalog (source key parity test)
├── i18n/locales/fa.json      # complete Persian catalog
└── app/
    ├── app.vue               # initTheme + initLocaleSync (one-time <html> sync)
    ├── layouts/default.vue   # sidebar | main(topbar+page+docs rail) | terminal | modals
    ├── pages/                # index (dashboard), learn (workspace), documentation, playground
    ├── types/index.ts        # ProjectViewModel, TerminalLine, … (app-facing view models)
    ├── data/                 # ALL mock content lives here (never in components)
    │   ├── mock-projects.ts      # tutorial-1 (starter) + tutorial-2, ezgit-mock/* names
    │   ├── mock-lessons.ts       # 3 paths, 5 lessons, steps + concept blocks (en+fa)
    │   └── mock-commands.ts      # 25 CommandDefinitions in 8 categories (en+fa)
    ├── repositories/         # interfaces + mock implementations (Phase 2/3 swap seam)
    │   ├── project.repository.ts     # ProjectRepository → MockProjectRepository
    │   ├── commands.repository.ts    # CommandRepository → MockCommandRepository
    │   ├── learning.repository.ts    # LearningRepository → MockLearningRepository
    │   └── execution.repository.ts   # TerminalExecutor → MockTerminalExecutor
    ├── stores/               # reactive factories + useXStore() singletons
    │   ├── projects.store.ts  # list/create/delete/reset/setActive, tutorial-N sequencing
    │   ├── terminal.store.ts  # session log, executor seam, clear tick, resetProject
    │   ├── learning.store.ts  # current lesson/step, per-lesson progress
    │   └── docs.store.ts      # search, category expansion, command selection
    ├── composables/
    │   ├── useTheme.ts        # light/dark + <html data-theme> + persistence
    │   ├── useAppLocale.ts    # en/fa switching, dir/data-locale sync, cookie+storage
    │   ├── useSidebar.ts      # sidebar collapse + docs rail (useDocsPanel)
    │   └── useProjectModals.ts# modal controller (new/details/confirm state machine)
    ├── components/
    │   ├── ui/                # 11 primitives: BaseButton, BaseCard, BaseBadge, BaseInput,
    │   │                      # BaseModal, ProgressBar, ThemeToggle, LocaleSwitcher,
    │   │                      # IconButton, ConfirmModal, IconBase (38 inline SVGs)
    │   ├── layout/            # AppSidebar, AppTopBar, SidebarNav, GitHubCard, UserCard
    │   ├── learning/          # DashboardHero, RepositorySummary, LessonStepsCard,
    │   │                      # LessonStepItem, LessonLearnTab, LessonVisualizeTab,
    │   │                      # LessonDetailsTab, LessonDetailCard, LevelBadge,
    │   │                      # CommitTimelineViz
    │   ├── docs/              # DocsPanel, CommandSearch, CommandCategoryList,
    │   │                      # CommandDetails, DocsCourseTab, DocsProgressTab
    │   ├── terminal/          # TerminalPanel, TerminalScreen (xterm host), ProjectFilesTab
    │   └── projects/          # ProjectModals, NewProjectModal, ProjectDetailsModal
    ├── utils/
    │   ├── mock-git-engine.ts # pure in-memory Git simulation (status/add/commit/log/…)
    │   └── localized.ts       # pickLocalized, directionFor, normalizeQuery, formatRelativeTime
    └── test-utils.ts          # mountWithPlugins (vue-i18n + memory router + teleport stub)
```

Tests live next to sources as `*.spec.ts` (12 files, 54 tests).

## 3. Layout structure

`layouts/default.vue` composes the reference layout:

```
┌─────────┬──────────────────────────────────┬──────────────┐
│ AppSide │ AppTopBar                        │  (docs rail  │
│ bar     ├──────────────────────────────────┤   overlays   │
│ (collap-│ <NuxtPage />                     │   right side │
│  sible) │                                  │   on / only) │
├─────────┴──────────────────────────────────┴──────────────┤
│ TerminalPanel (bottom, dark in both themes, collapsible)   │
└───────────────────────────────────────────────────────────┘
+ <ProjectModals /> (single mount) + responsive drawer on mobile
```

- **Sidebar:** logo, nav (Learning/Documentation/Playground), Projects list
  with `Active` badge + details action, New Project, GitHub connection card,
  account card (theme, language, Sign Out info). Collapse → icon rail;
  mobile → overlay drawer.
- **Docs rail:** `useDocsPanel` — open by default on `/` (dashboard, per
  reference 2), closed on other routes, toggled anywhere from the top bar.
- **Terminal:** fixed bottom panel; tabs Terminal / Project Files; Clear,
  Reset Project (confirmed), collapse + tall toggle. Dark in **both** themes
  (terminal tokens are theme-invariant by design).

## 4. State stores (no Pinia)

Plain factories (`createXStore(repository?)`) with a `useXStore()` singleton —
each factory takes its repository as an optional parameter, which makes every
store unit-testable with a fresh instance while the app shares one singleton
per module. When Phase 2 lands API-backed repositories, only the constructor
argument changes.

| Store    | Owns                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| projects | project list, `activeProjectId`, create (sequential `tutorial-N`), delete (never renumbers), reset, `commitCount` |
| terminal | session `lines` (monotonic ids), `execute()` via `TerminalExecutor`, `clearTick`, `resetProject()`                |
| learning | `currentLessonId`/`currentStepId`, per-lesson completed steps, progress `{completed,total}`                       |
| docs     | `query`, expanded categories, `selectedCommandId`, filtered groups (pure `filterCommandGroups`)                   |

Modal visibility lives in `useProjectModals` (not a store — UI-only state).

## 5. Mock data & repository seams (Phase 2/3 integration)

Everything the UI shows is data-driven from `app/data/*` through
`app/repositories/*` interfaces:

```ts
interface ProjectRepository {
  list();
  create();
  delete();
  reset();
}
interface CommandRepository {
  categories();
  byId();
  byIds();
  search();
}
interface LearningRepository {
  paths();
  lessons();
  lessonById();
}
interface TerminalExecutor {
  execute(input);
  reset();
  getState();
}
```

- **MockGitEngine** (`app/utils/mock-git-engine.ts`) is a pure in-memory Git
  simulation: `git status/add/commit/log/diff/branch/switch/checkout/remote/
init/config/merge/stash/tag/--version/help` behave like a tiny real
  repository (untracked → staged → committed, HEAD branch marker). **Network
  verbs (`push/pull/fetch`) always answer** `mock mode: "git X" is disabled —
nothing was sent to GitHub` — the mock can never claim a remote side effect
  (Phase 1 restriction).
- **Phase 3 swaps the executor:** `TerminalScreen` renders lines; the store
  formats prompts; `MockTerminalExecutor.execute()` is the single seam a real
  container-backed executor (docs/GIT-ENGINE.md, SECURITY.md) replaces.
  Presentation and execution never mix in components.
- **Phase 2 swaps repositories:** replace `new MockXRepository()` defaults in
  the store factories with API-backed implementations (REST/WebSocket per
  docs/API.md); components and stores stay untouched.

Lesson content, command docs, and project names exist **only** in
`app/data/*` (+ `@ezgit/learning-engine` types) — no lesson strings are
hardcoded in Vue components (enforced by review; content parity across locales
is test-enforced).

## 6. Design tokens in the app

- Source of truth: `packages/ui/src/tokens.ts` ↔ `packages/ui/styles/tokens.css`
  (parity tests). Phase 1 **recalibrated values** to match the reference
  images (green accent `#16a34a`/`#22c55e`, warm-neutral surfaces, flat dark
  terminal `#0f1319` in both themes); token **names are unchanged** from Phase 0.
- Tailwind 4 mapping (`app/assets/css/main.css`, `@theme inline`): color,
  typography, radius, and shadow tokens map to same-named utilities —
  `bg-accent`, `text-foreground-muted`, `border-border`, `font-mono`,
  `rounded-xl`, `shadow-xs`, … Layout dimensions are consumed as
  `var(--layout-*)` values (`w-[var(--layout-sidebar-width)]` etc.).
  Components use **only** these semantic utilities + a few token-based helper
  classes (`.terminal-ltr`, `.prose-fa`, `.scroll-panel`). No hardcoded
  hex/px colors.
- Theming: `<html data-theme="light|dark">` + CSS-variable overrides; the
  token names are identical across themes (only values change), so no
  component branches on theme.
- LTR/RTL: `dir` comes from the active locale (`useAppLocale`); code, chips,
  terminal, and numeric fractions are forced LTR via `dir="ltr"` /
  `.terminal-ltr` (`unicode-bidi: isolate`) so commands never mirror.

## 7. Localization

- `@nuxtjs/i18n` with `strategy: 'no_prefix'`, `detectBrowserLanguage` cookie
  (`ezgit-locale`) — SSR renders the stored locale without a flash.
- `useAppLocale().setLocale()` routes through the module's composer
  `setLocale` (lazy messages + cookie) and additionally persists to
  localStorage + `<html dir>/<data-locale>`; `initLocaleSync()` (app.vue)
  restores the stored locale on load.
- Catalogs `i18n/locales/{en,fa}.json` are key-parity tested (no missing or
  empty translations). Persian uses Vazirmatn (`[data-locale='fa']`) with
  `prose-fa` line-height; localized content (`LocalizedText`) falls back to
  English via `pickLocalized`.

## 8. Interactions (all working — no decorative controls)

sidebar collapse/expand · responsive drawer · theme switch (persisted) ·
language switch (persisted, RTL flip) · docs rail toggle · command search
(live filtering, match counts) · category expand/collapse · command selection
→ details · lesson tab switching (Learn/Visualize/Details) · lesson step
selection + "Mark step complete" · "Run" executes the step command in the mock
terminal · project switch/create (sequential names)/details/delete-confirm/
reset-confirm · terminal expand/collapse/tall · terminal Clear + Reset Project
(confirmed) · Project Files tab with mock file state.

## 9. Screenshots

Captured from the running app (headless Chromium) in
`docs/screenshots/phase-1/`:

| File                   | Shows                                    |
| ---------------------- | ---------------------------------------- |
| `dashboard-light.png`  | Learning dashboard, light theme          |
| `dashboard-dark.png`   | Learning dashboard, dark theme           |
| `dashboard-fa-rtl.png` | Dashboard in Persian (RTL)               |
| `workspace-light.png`  | Learning workspace, light theme          |
| `workspace-dark.png`   | Learning workspace, dark theme           |
| `workspace-fa-rtl.png` | Workspace in Persian (RTL, terminal LTR) |
| `documentation.png`    | Documentation page                       |
| `playground.png`       | Playground page                          |

## 10. Testing & validation

- `pnpm check` = format + lint + typecheck (`vue-tsc`) + all tests — green.
- Web tests (54): stores (projects/terminal/learning/docs), MockGitEngine
  semantics (incl. "nothing was sent to GitHub"), theme switching + persistence,
  locale catalog parity (en/fa), docs filtering/selection, sidebar navigation &
  project switching & collapse, lesson steps & progress, ConfirmModal flows,
  i18n helpers (RTL direction, relative time, query normalization).
- Design-token parity tests remain in `packages/ui/src/tokens.spec.ts` (8).
- Component tests use real vue-i18n messages + memory-router navigation
  (`app/test-utils.ts`) — no NuxtLink/mocks needed (`<RouterLink>`).

## 11. Known limitations (Phase 1 by design)

- Mock-only data: no GitHub, no auth, no real Git execution, no persistence
  beyond `localStorage` (theme/locale) — refresh resets projects/progress.
- Terminal input is a line editor (command + Enter), not a raw PTY; xterm.js is
  the display/input host so Phase 3 can deepen it.
- One dev-only console warning appears when the stored locale differs from the
  SSR-rendered locale on first load (hydration mismatch self-heals; the cookie
  prevents it on subsequent loads).
- `css.devSourcemap` deprecation warning from Nuxt's own defaults — cosmetic.
- Modal focus-trap is Escape-based (no focus ring cycling yet).
- Mobile drawer covers the docs rail; docs rail is desktop-first (per refs).

## 12. Phase 2/3 integration checklist

1. **Phase 2 (backend):** implement `ProjectRepository`/`LearningRepository`
   over REST+WS (docs/API.md), pass into the store factories; keep
   `MockXRepository` for tests/storybook. GitHub App calls stay server-side
   (tokens never reach the browser — SECURITY.md).
2. **Phase 3 (execution):** implement `TerminalExecutor` over the worker
   protocol (docs/GIT-ENGINE.md); swap the default in `createTerminalStore`.
   `MockGitEngine` remains the deterministic test double. Execution stays in
   isolated containers only.
3. Keep tokens/components/content-data boundaries as-is; both phases extend
   repositories and data modules, not presentation components.
