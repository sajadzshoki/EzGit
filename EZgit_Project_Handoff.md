# EZgit --- Project Handoff & Product Specification

**Product:** EZgit (Easy Git)\
**Tagline:** Learn Git by Doing\
**Status:** Working specification, 30 November 2026\
**Purpose:** Preserve the decisions, requirements, design direction,
technical proposals, roadmap, and unresolved questions from the planning
conversation.

## 1. Product vision

EZgit is a minimal, interactive Git learning platform. Users learn Git
by reading explanations, following structured lessons, visualizing Git
concepts, and running real Git commands in an integrated browser
terminal.

**EZgit is an educational learning workspace, not an IDE and not a VS
Code clone.**

Principles: - Learn by doing: connect explanations to real command
execution. - Keep the interface simple, balanced, and easy to
navigate. - Show what Git operations change, not only command syntax. -
Make experimentation recoverable. - Keep modules extensible for advanced
Git, scoring, achievements, and future AI. - Support English and
Persian, LTR and RTL. - Support Light and Dark themes using the same
semantic design-token system.

## 2. Confirmed decisions

  -----------------------------------------------------------------------
  Area                                Decision
  ----------------------------------- -----------------------------------
  Product name                        **EZgit** --- Easy Git

  Audience                            Beginners and intermediate/advanced
                                      learners

  Terminal                            Real Git CLI execution, not a
                                      simulator

  Repository visibility               Public GitHub repositories
                                      initially

  Learning model                      Both structured course/lessons and
                                      standalone command documentation

  AI                                  Deferred until after MVP

  Languages                           English and Persian

  Initial workspace                   One default learning workspace

  Initial project                     `tutorial-1`

  New projects                        Sequential names such as
                                      `tutorial-2`, `tutorial-3`

  Project deletion                    Prefer in-product deletion if
                                      GitHub permissions allow; otherwise
                                      guide user to GitHub

  Theme                               Light and Dark

  Density                             Balanced

  Sidebar                             Collapsible

  Documentation panel                 Toggleable

  Terminal position                   Bottom of main workspace

  Landing view                        Learning, not a separate
                                      analytics-heavy dashboard

  UI references                       The two user-uploaded GitLearn
                                      screenshots are the authoritative
                                      design references
  -----------------------------------------------------------------------

### User level onboarding

On first entry, ask the user to select: - **Beginner:** no meaningful
Git experience. - **Intermediate:** knows basic commands and has used
Git. - **Advanced:** familiar with branches, merging, and remotes.

The selection recommends a starting learning path. It must not restrict
access to the full documentation library.

## 3. UI reference and design direction

The user uploaded two reference images. They are the source of truth for
Phase 1, not loose inspiration.

### Reference A --- Lesson workspace

-   Left sidebar: product identity, navigation, projects, GitHub
    connection, account.
-   Main learning card: level, lesson title, short explanation,
    progress, numbered steps.
-   Right-side lesson area with **Learn**, **Visualize**, and
    **Details** tabs.
-   Git history/state visualization where useful.
-   Dark terminal panel across the bottom.

### Reference B --- Main learning dashboard

-   Left sidebar: Learning, Documentation, Playground, Projects, GitHub
    connection, account.
-   Main area: welcome/learning entry point and repository summary.
-   Right-side Git Commands panel with search and categories.
-   Bottom terminal.
-   Light and Dark versions share the same structure.

### UI rules

-   Do not create a VS Code-like IDE.
-   Do not add a permanent IDE-style file explorer or unnecessary
    panels.
-   Sidebar is collapsible.
-   Documentation/Git Commands panel is toggleable.
-   Terminal is at the bottom and available across relevant views.
-   Preserve terminal session state during navigation where technically
    appropriate.
-   Implement both dashboard and lesson workspace.
-   Light and Dark themes share one token system.
-   Desktop-first; on small screens sidebar becomes a drawer,
    documentation can become full-screen, and terminal becomes a
    manageable bottom panel.
-   Match the reference images' overall layout, hierarchy, proportions,
    spacing, and component placement.

### Initial navigation

-   Learning
-   Documentation
-   Playground
-   Projects
-   GitHub connection/account
-   User account

Keep navigation shallow. Projects should be visible in the sidebar with
a clear **New Project** action.

## 4. Core product features

### 4.1 GitHub connection and onboarding

-   Users connect GitHub before creating/syncing a GitHub-backed
    learning repository.
-   GitHub App is the preferred integration direction, subject to
    permission-flow validation.
-   Users without GitHub need a short guide, account-creation link, and
    return instructions.
-   Keep EZgit authentication/session identity conceptually separate
    from GitHub authorization, even if the first onboarding feels
    seamless.
-   Never expose GitHub tokens to the browser or store secrets in
    tutorial repositories.

### 4.2 Projects and repositories

-   One default workspace initially.
-   First repository: `tutorial-1`.
-   New Project creates the next sequential repository: `tutorial-2`,
    etc.
-   Backend owns sequence generation; do not calculate it only in the
    frontend.
-   Deletion must not renumber remaining projects.
-   Handle name collisions and previously deleted repository names.
-   Each project has independent Git state, branches, history, execution
    session, and relevant learning progress.
-   Show the active project clearly.
-   Provide a reset/recovery action for damaged practice projects.
-   Repository deletion is destructive: require explicit confirmation
    and explain permanence.
-   In-product deletion requires the appropriate GitHub permission. If
    permission is absent, guide the user to GitHub.

### 4.3 Learning system

-   Both structured lessons and standalone command documentation.
-   Lessons organized by level and learning path.
-   A lesson may contain: concept, explanation, when to use, syntax,
    example, guided steps, expected result, visualization, details,
    practical task, and validation.
-   User can run relevant commands from lesson/documentation context.
-   Persist progress in the backend.
-   User level recommends a path; it does not restrict documentation
    access.
-   Keep lesson content separate from Vue components; do not hardcode
    the catalog in UI components.

### 4.4 Git command documentation

Searchable and categorized command reference. Initial category ideas: -
Getting Started - Basic Commands - History - Branching - Merging -
Remote - Undoing Changes - Advanced

Each command entry should support: - Name and syntax - Plain-language
explanation - What it does - When to use it - Example - Expected
output/state change where useful - Related commands - Risk/caution notes
for destructive operations - Related lessons

The catalog must be data-driven and extensible.

### 4.5 Real terminal and execution engine

-   Real Git commands execute in an isolated environment.
-   xterm.js is the proposed browser terminal UI.
-   Backend streams output, likely through WebSocket.
-   Git execution belongs in a dedicated worker/service, not the browser
    or unrestricted API host.
-   Isolate users and repositories.
-   Support output/errors, session lifecycle, reconnect, clear terminal,
    reset project, and resource limits.
-   Define a known clean reset/snapshot strategy.
-   Mock terminal UI is acceptable in the UI-only phase; do not claim
    real execution until the engine exists.

**Security:** Never run arbitrary learner commands on the host. Use
isolated containers with strict CPU, memory, process, filesystem,
network, time, and lifecycle limits. Do not mount the Docker socket or
host secrets into learner containers.

### 4.6 Git visualization

-   Include a Visualize tab in lessons.
-   Explain commits, HEAD, branches, and history.
-   Visualizations must represent actual or explicitly modeled
    repository state accurately.
-   Keep visualization components independent from terminal
    implementation and lesson content.

### 4.7 Playground

-   Provide a less-guided area for experimentation.
-   Use the same isolated execution model and project context.
-   Keep its UI consistent with the learning workspace.
-   Add advanced scenarios incrementally.

### 4.8 Progress and future gamification

MVP: basic lesson/step completion and learning progress.

Post-MVP: points, achievements/badges, challenges, leaderboards,
personalized paths.

Design extension points, but do not build a speculative gamification
engine during MVP.

### 4.9 AI

AI is explicitly deferred until after MVP. Possible future
capabilities: - Explain commands and errors. - Analyze repository
state. - Give contextual hints without doing the exercise for the
learner. - Recommend the next lesson.

Do not add AI API dependencies or AI UI to the initial implementation
unless separately approved.

## 5. Proposed technology stack

This is the stack proposed during planning. It is a **working
recommendation, not yet explicitly confirmed as final**. Phase 0 should
inspect the repository and validate it.

### Frontend

-   Nuxt 4
-   Vue 3
-   TypeScript
-   Tailwind CSS
-   VueUse where useful
-   xterm.js for terminal rendering

### Backend

-   Node.js
-   NestJS
-   TypeScript
-   PostgreSQL
-   Prisma ORM
-   WebSocket support for terminal streaming

### Execution

-   Docker
-   Git CLI
-   Isolated execution workers

### Integration

-   GitHub App preferred for repository permissions and operations.
-   Keep GitHub operations behind backend modules.
-   Apply least-privilege permissions.
-   Repository deletion requires suitable administration permission; do
    not request broader permissions without a product need.

### Monorepo tooling

-   pnpm workspaces
-   Turborepo only if it provides clear benefit; avoid unnecessary
    tooling.

### Proposed repository structure

``` text
ezgit/
├── apps/
│   ├── web/                  # Nuxt application
│   ├── api/                  # NestJS API
│   └── execution-worker/     # Isolated Git execution service
├── packages/
│   ├── shared-types/
│   ├── git-core/
│   ├── learning-engine/
│   ├── ui/
│   └── config/
├── infrastructure/
│   ├── docker/
│   └── compose/
├── docs/
│   ├── MASTER.md
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DESIGN-SYSTEM.md
│   ├── DATABASE.md
│   ├── GIT-ENGINE.md
│   ├── GITHUB-INTEGRATION.md
│   ├── LEARNING-SYSTEM.md
│   ├── LOCALIZATION.md
│   ├── SECURITY.md
│   ├── ROADMAP.md
│   └── DEVELOPMENT-GUIDELINES.md
├── docker-compose.yml
└── README.md
```

Adjust this after inspecting the actual repository. Do not force all
services into the monorepo if the MVP does not benefit from it.

## 6. Design system requirements

The UI must be fully token-based. Define semantic tokens for: - Colors:
background, surface, elevated surface, text, muted text, border, accent,
success, warning, danger, focus. - Typography: font families, sizes,
weights, line heights. - Spacing scale. - Border radii. - Shadows. -
Layout dimensions: sidebar width, collapsed width, content width,
documentation width, terminal height. - Component states: hover, active,
focus, disabled, selected. - Light and Dark themes. - LTR and RTL
behavior.

Rules: - Components use semantic tokens, not scattered hardcoded
colors. - Keep both themes aligned in layout and spacing. - Avoid
decorative gradients and excessive animation. - Use readable typography
and monospace fonts for commands/terminal. - Support Persian typography
and RTL without reversing code direction; code and commands remain
LTR. - Build reusable components where there is real reuse; avoid
premature abstractions.

## 7. Engineering and architecture rules

-   UI components must not own business logic.
-   Git execution logic belongs in the execution module, never in Vue
    components.
-   GitHub API calls belong in the backend integration module.
-   Learning content and command catalog are data-driven.
-   Define clear module contracts and shared types.
-   Avoid circular dependencies.
-   Document and validate environment variables.
-   Never commit secrets, tokens, private keys, or production
    credentials.
-   Use consistent error handling and structured logging.
-   Add tests for meaningful business logic and integration boundaries.
-   Do not implement speculative abstractions for unbuilt features.
-   Update docs when architecture, APIs, data models, or tokens change.
-   Agents read `MASTER.md` and relevant module docs before changing
    code.
-   Inspect existing code/config before replacing it.
-   Work phase by phase; do not start a later phase without approval.

## 8. Development roadmap

### Phase 0 --- Product Foundation

Purpose: establish repository structure, architecture baseline,
documentation, and engineering standards.

Scope: 1. Inspect existing repository and configuration. 2. Propose and
establish project structure. 3. Configure package manager/workspaces. 4.
Establish TypeScript, lint, formatting, and test conventions. 5. Create
meaningful project documentation. 6. Define architecture boundaries and
security assumptions. 7. Define initial design-token strategy. 8.
Validate configuration and run available checks.

Do not build product UI or business features in Phase 0.

A Phase 0 prompt has already been supplied. It instructs the agent to
stop after Phase 0 and report structure, decisions, documents, checks,
limitations, and approvals.

### Phase 1 --- UI & Design System

Purpose: implement reference-based frontend with mock data.

Expected scope: - Main Learning Dashboard based on Reference B. - Lesson
Workspace based on Reference A. - Collapsible sidebar. - Toggleable
right-side Documentation/Git Commands panel. - Bottom terminal UI with
mock output. - Light and Dark themes. - Token-based design system. -
Projects list and New Project interaction using mock data. - GitHub
connection/account UI using mock state. - Level badge and learning
progress. - Learn / Visualize / Details tabs. - Command categories,
search, and command detail states. - Responsive behavior. - Reusable
components and UI tests.

**Mandatory:** Attach both original user-uploaded reference images to
the Phase 1 agent prompt. Agent must inspect both before coding and
treat them as the source of truth. Do not substitute an IDE/VS Code
design. Do not connect real GitHub or implement real Git execution in
Phase 1 unless separately approved.

The complete Phase 1 prompt has not yet been delivered.

### Phase 2 --- Authentication & GitHub

-   Decide account authentication/session mechanism.
-   Implement GitHub App authorization.
-   Build GitHub onboarding and no-account guidance.
-   Store user and GitHub authorization metadata securely.
-   Create public tutorial repositories.
-   Create sequential projects.
-   Switch active project.
-   List/delete repositories when permissions allow.
-   Handle permission denial and GitHub API errors.

### Phase 3 --- Git Execution Engine

-   Implement isolated execution worker.
-   Manage container lifecycle and limits.
-   Clone/push/sync tutorial repositories.
-   Execute Git CLI.
-   Connect xterm.js through WebSocket.
-   Stream output/errors.
-   Manage sessions and reconnects.
-   Implement reset/snapshot strategy.
-   Validate isolation and security.

### Phase 4 --- Git Learning System

-   Build command catalog and documentation.
-   Implement learning paths by user level.
-   Implement lesson content and steps.
-   Connect lessons to terminal execution.
-   Validate exercise outcomes.
-   Persist progress.
-   Implement Git state/history visualizations.
-   Add guided and free-play experiences.

### Phase 5 --- Stabilization & MVP Release

-   End-to-end and integration tests.
-   Execution security testing.
-   Multi-user/session tests.
-   GitHub rate-limit and failure handling.
-   Reset and delete flow validation.
-   Logging and monitoring.
-   Deployment documentation.
-   UX and accessibility review.
-   Production readiness review.

### Post-MVP

-   AI Tutor
-   Points and achievements
-   Challenges
-   Leaderboards
-   Advanced Git exercises
-   Multiple independent workspaces
-   Personalized learning recommendations

## 9. Open decisions --- do not silently assume

1.  **Authentication:** GitHub-only sign-in or independent EZgit
    email/social authentication? Planning preference was simple
    GitHub-first onboarding, but final auth/session design is open.
2.  **GitHub authorization model:** Decide GitHub App installation, user
    authorization, or a combination appropriate to repository ownership
    and user access.
3.  **Repository ownership:** Confirm whether tutorial repositories are
    created directly under the user's personal GitHub account.
4.  **Name collisions:** Define behavior if `tutorial-N` already exists
    or was deleted.
5.  **Reset semantics:** Decide whether reset force-resets remote,
    recreates repository, restores a snapshot, or resets only the
    container. Explain destructive effects.
6.  **Terminal command scope:** Real terminal is selected; safe
    shell-command policy still needs design.
7.  **Network access:** Define required GitHub network access and
    whether arbitrary outbound access is blocked.
8.  **Execution lifetime:** Decide idle timeout, max duration,
    concurrent sessions, and resource quotas.
9.  **Persistence:** Decide which terminal state, files, and session
    details persist after logout/timeout.
10. **Curriculum:** Finalize exact first commands/lessons for all three
    levels.
11. **Persian content:** Decide translated English source vs
    independently authored Persian lessons.
12. **Deployment:** Choose hosting, container orchestration, secrets
    management, and monitoring.
13. **Database:** Finalize entities after auth, project, execution, and
    learning flows are specified.
14. **Brand availability:** EZgit is selected as the working name;
    domain, trademark, and social handle availability have not been
    verified.

## 10. Suggested initial Git curriculum (not final)

### Beginner

-   `git --version`
-   `git config`
-   `git init`
-   `git status`
-   `git add`
-   `git commit`
-   `git log`
-   `git diff`

### Intermediate

-   `git branch`
-   `git switch`
-   `git checkout`
-   `git merge`
-   `git remote`
-   `git fetch`
-   `git pull`
-   `git push`
-   `git stash`

### Advanced

-   `git rebase`
-   `git cherry-pick`
-   `git reset`
-   `git revert`
-   `git reflog`
-   `git bisect`
-   `git tag`
-   `git worktree`

Teach each command with context, examples, expected repository state,
and risk warnings. Destructive commands require safe practice scenarios.

## 11. Current execution status

-   Product name EZgit selected.
-   Audience, terminal type, public repositories, learning model,
    languages, AI deferral, UI layout behavior, and reference-based
    design direction confirmed.
-   Two UI reference images were uploaded by the user and must be
    attached again to the Phase 1 agent prompt.
-   Phase 0 prompt has been delivered.
-   Phase 0 execution report has not yet been reviewed in this planning
    thread.
-   Phase 1 prompt has not yet been delivered.
-   The proposed stack is not yet explicitly locked by the user.

## 12. Resume instructions for a new chat

Attach this document and say:

> We are continuing EZgit. Treat this handoff document as the continuity
> source. Preserve confirmed decisions and distinguish them from
> proposals/open questions. Do not restart product discovery
> unnecessarily. First ask me for the latest Phase 0 agent report if it
> is not included. Review it against this specification, identify
> discrepancies and decisions needing approval, then prepare the
> complete Phase 1 implementation prompt. Both original UI reference
> images must be attached to the Phase 1 agent prompt.

------------------------------------------------------------------------

**End of document.**
