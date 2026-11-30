# EZgit — Product Requirements Document (PRD)

**Status:** living document — Phase 0 baseline. Supersedes only where it
conflicts with [EZgit_Project_Handoff.md](../EZgit_Project_Handoff.md)'s
_confirmed_ decisions; open questions stay open until decided in ROADMAP.md.

---

## 1. Product vision

EZgit (Easy Git) helps people learn Git through real hands-on practice:
structured lessons, a searchable command documentation, visualizations of what
commands change, and a real Git terminal in the browser — all in one clean,
educational workspace.

**Tagline:** Learn Git by doing.

### Principles

- **Learn by doing** — every explanation connects to real command execution.
- **Show what changes** — Git state and history visualizations, not only syntax.
- **Safe experimentation** — recoverable mistakes, resettable practice repos.
- **Simple, balanced interface** — educational SaaS, not an IDE.
- **Extensible** — new commands, levels, achievements, and AI later without rewrites.
- **Bilingual** — English and Persian, LTR and RTL, from the start.

## 2. Goals and non-goals

### Goals (MVP)

- Onboard a GitHub account and provision a learning workspace with tutorial
  repositories.
- Teach Git at three levels: beginner, intermediate, advanced — via structured
  paths and standalone command documentation.
- Run real Git commands in an isolated, streamed browser terminal.
- Visualize commits, branches, HEAD, and history inside lessons.
- Persist learning progress server-side.
- Ship light + dark themes and en + fa locales.

### Non-goals (explicitly out of MVP)

- IDE features (file explorer, code editing, multi-file workspace).
- AI tutoring (post-MVP; see handoff §4.9).
- Gamification beyond basic progress (points/badges/leaderboards post-MVP).
- Multiple independent workspaces per user (post-MVP extension point).
- Mobile-first UX (desktop-first; small screens degrade gracefully).
- Private/enterprise repository support, self-hosted Git servers.
- Real-time collaboration.

## 3. Audience and personas

| Persona          | Profile                       | Needs                                                          |
| ---------------- | ----------------------------- | -------------------------------------------------------------- |
| **Beginner**     | No meaningful Git experience. | Guided paths, plain language, safe sandbox, strong validation. |
| **Intermediate** | Knows basics; wants fluency.  | Branching/merging depth, remote workflows, quick reference.    |
| **Advanced**     | Comfortable; wants mastery.   | rebase/cherry-pick/reflog/bisect, edge cases, risk modeling.   |

On first entry the user self-selects a level. The selection **recommends** a
starting path and never restricts access to the full documentation library.

## 4. Core user journeys

### J1 — First-time onboarding

1. Sign in / create account (mechanism is an open decision — auth TBD Phase 2).
2. Select level (beginner / intermediate / advanced).
3. Connect GitHub (guided flow; users without a GitHub account get a short
   guide + account-creation link + return instructions).
4. Workspace is provisioned with `tutorial-1`; recommended learning path opens.

### J2 — Guided lesson

1. Open **Learning** → recommended or chosen lesson (Reference A layout).
2. Read the concept in the **Learn** tab; inspect the **Visualize** tab for
   repository state; open **Details** for syntax/output/risks.
3. Run suggested commands in the bottom terminal (pre-filled from the step).
4. Step validates expected outcome; progress persists; next step unlocks.

### J3 — Command documentation lookup

1. Open **Documentation** (right-side Git Commands panel, searchable).
2. Browse categories (Getting Started, Basic, History, Branching, Merging,
   Remote, Undoing Changes, Advanced).
3. Open a command entry: syntax, what it does, when to use, examples, expected
   state change, related commands, risk notes, related lessons.
4. Run the example directly against the active project.

### J4 — Project lifecycle

1. **New Project** in the sidebar → backend allocates `tutorial-N` (next free
   sequence number; deletion never renumbers) and creates the GitHub repo.
2. Switch active project; each project has independent git state, history,
   session, and progress.
3. Reset a damaged practice project (explicit destructive confirmation).
4. Delete a project (explicit confirmation; in-product when permissions allow,
   otherwise guided to GitHub).

### J5 — Playground (free practice)

1. Open **Playground** with the active project and terminal.
2. Experiment with less guidance; same sandbox safety and reset options.

## 5. Functional requirements

### FR-1 GitHub connection & workspace

- GitHub connection required before repository provisioning.
- Preferred integration: GitHub App (subject to permission-flow validation).
- EZgit identity/session stays conceptually separate from GitHub authorization.
- One default workspace per user (MVP).

### FR-2 Projects & repositories

- Repositories are **public** GitHub repos named `tutorial-1`, `tutorial-2`, …
- Backend owns name-sequence generation; frontend never computes names.
- Handle collisions and previously deleted names (policy open — see ROADMAP).
- Reset/recovery action for damaged projects; destructive actions require
  explicit, explained confirmation.

### FR-3 Learning system

- Structured lessons + standalone command documentation (both data-driven).
- Lesson parts: concept, explanation, when to use, syntax, example, guided
  steps, expected result, visualization, details, practical task, validation.
- Run relevant commands from lesson/documentation context.
- Progress persisted server-side (per user, per lesson, per step).

### FR-4 Command documentation

- Searchable, categorized catalog with the entry fields listed in J3.
- Risk/caution notes mandatory for destructive operations.
- Catalog extensible without UI changes (data-driven).

### FR-5 Terminal & execution

- Real Git CLI execution in isolated containers (Phase 3+; mock terminal UI in
  the UI-only phase — **never claim real execution before the engine exists**).
- xterm.js frontend; WebSocket streaming; session lifecycle, reconnect,
  clear, reset, resource limits.

### FR-6 Visualization

- **Visualize** tab in lessons: commits, HEAD, branches, history.
- Must represent actual repository state or explicitly labeled modeled state.
- Independent of terminal implementation and lesson content.

### FR-7 UX platform

- Light + dark themes on one semantic token system (docs/DESIGN-SYSTEM.md).
- en + fa with RTL support (docs/LOCALIZATION.md).
- Desktop-first; responsive degradation: sidebar → drawer, docs panel →
  full-screen overlay, terminal → manageable bottom panel.

## 6. UI reference authority

The two uploaded EZgit UI reference images are the **authoritative visual
reference** for Phase 1:

- **Reference A** — lesson workspace (left sidebar; learning card with level,
  title, progress, numbered steps; Learn / Visualize / Details tabs; bottom
  dark terminal).
- **Reference B** — main learning dashboard (left sidebar with Learning /
  Documentation / Playground / Projects / GitHub / account; welcome + repo
  summary; right Git Commands panel with search + categories; bottom terminal).

Rules: match layout, hierarchy, proportions, spacing, placement. Do **not**
substitute an IDE/VS Code design. The terminal is an integrated learning
component, not the whole application. (Note: the reference images must be
attached to the Phase 1 agent prompt — they were not available in Phase 0; the
semantic token layer is designed to be hue-tunable when they are.)

## 7. Navigation

Sidebar (collapsible): **Learning · Documentation · Playground · Projects ·
GitHub connection · Account**. Projects listed with a clear **New Project**
action; active project always visible. Keep navigation shallow.

## 8. Success metrics (MVP)

- Onboarding completion (GitHub connected + first project provisioned) > 70%.
- First lesson completed by > 50% of onboarded users.
- Step-validation success rate healthy (> 75% within 3 attempts).
- Terminal error rate < 5% of executed commands (engine faults, not user errors).
- p95 command latency (execution start → first output) < 2s.

## 9. Open product questions

Tracked in [ROADMAP.md](ROADMAP.md) §Open decisions — notably: auth mechanism,
GitHub authorization model, repository ownership, name-collision policy, reset
semantics, command scope policy, network policy, session quotas, persistence
after logout, curriculum finalization, Persian content authoring strategy,
deployment, brand/legal availability.
