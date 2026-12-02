# EZgit — Learning System

**Modules:** `packages/learning-engine` (content schema + pipeline) and the
learning module of `apps/api` (progress persistence).
**Status:** Phase 0 defines the content model; content authoring and the
pipeline land in Phase 4.

---

## 1. Learning model

Two complementary formats (handoff §4.3):

1. **Structured lessons** — ordered steps with guidance, validation, and
   visualizations, grouped into **learning paths** by level.
2. **Standalone command documentation** — searchable, categorized reference
   usable independently of any lesson.

User level (beginner / intermediate / advanced) **recommends** a starting
path; it never restricts documentation access.

## 2. Content is data (binding rule)

All lessons, steps, and command docs are authored as JSON/Markdown files under
`packages/learning-engine/content/` and loaded by the content pipeline.
**Never hardcode catalog content in Vue components.** The schema is
`ContentCatalog` in `@ezgit/learning-engine` (source of truth:
`src/content-types.ts`).

### Localization of content

Every human-readable string is `LocalizedText`:

```jsonc
{ "en": "Show staged and unstaged changes.", "fa": "نمایش تغییرات staged و unstaged." }
```

- `en` is the source language and always required; `fa` fills in incrementally
  ([LOCALIZATION.md](LOCALIZATION.md) §Translation workflow).
- Commands, syntax, output samples stay untranslated and LTR.

## 3. Command catalog

Entry fields (`CommandDefinition`): id, name, category, syntax, summary,
explanation, whenToUse, examples (command + explanation + expected),
expectedEffect, relatedCommandIds, **riskNotes (required for destructive
commands)**, relatedLessonIds.

Categories (initial): `getting-started`, `basic`, `history`, `branching`,
`merging`, `remote`, `undoing-changes`, `advanced`.

Extensibility: adding a command = adding one JSON entry (+ optional policy
update in the worker). No UI changes.

## 4. Lesson model

`LessonDefinition`: id, slug, level, pathId, order, title, summary,
estimatedMinutes, steps[], commandIds[], optional `visualization`.

`LessonStep`: id, title, body, optional `commandSuggestions` (argv examples
pre-fillable into the terminal), optional `expectedOutcome`.

A lesson may present (per handoff §4.3): concept, explanation, when to use,
syntax, example, guided steps, expected result, visualization, details,
practical task, validation.

### Learn / Visualize / Details tabs (Reference A)

| Tab       | Content source                                            |
| --------- | --------------------------------------------------------- |
| Learn     | Step body, guided actions                                 |
| Visualize | `VisualizationSpec` renderers (below)                     |
| Details   | Command entries: syntax, examples, expected effect, risks |

## 5. Learning paths (initial curriculum draft)

Curriculum finalization is an open decision (ROADMAP.md); the _suggested_
sequence from the handoff (§10) is adopted as the working draft:

- **Beginner:** `git --version`, `git config`, `git init`, `git status`,
  `git add`, `git commit`, `git log`, `git diff`
- **Intermediate:** `git branch`, `git switch`, `git checkout`, `git merge`,
  `git remote`, `git fetch`, `git pull`, `git push`, `git stash`
- **Advanced:** `git rebase`, `git cherry-pick`, `git reset`, `git revert`,
  `git reflog`, `git bisect`, `git tag`, `git worktree`

Destructive commands (reset, rebase, force-push) require safe practice
scenarios and explicit risk notes.

## 6. Progress & validation (implemented)

- Progress is per user, per lesson, per project (`LessonProgress` —
  docs/DATABASE.md §2), persisted server-side and **independent of terminal
  session state**: reconnecting, resetting, or destroying a sandbox never
  loses progress.
- A `LearningProfile` (level + current lesson) is created on onboarding; its
  absence marks a first-time user (the web shows the level modal). Level can
  be changed at any time and only recommends a path — access is never
  restricted.
- A lesson is `completed` when **every exercise has validated**; any activity
  marks it `in-progress`. Steps are guided reading and tracked separately
  (`completedStepIds`).
- Exercise validation runs **repository-state checks** server-side
  (`LearningService.validateExerciseForUser`): the API captures a snapshot via
  the fixed `INSPECTION_COMMANDS` set (`@ezgit/learning-engine/repo-state`),
  prefetches the files the checks read, and evaluates the `ValidationCheck`
  union. An exercise passes because the repository LOOKS right — never
  because a command was typed. Failures show every check's outcome.
- REST endpoints (auth-gated, `apps/api/src/learning/learning.controller.ts`):

  | Method | Path                                                  | Purpose                                                   |
  | ------ | ----------------------------------------------------- | --------------------------------------------------------- |
  | GET    | `/api/v1/learning/profile`                            | `LearningProgressSummary` (+ null profile pre-onboarding) |
  | POST   | `/api/v1/learning/profile`                            | set/change level                                          |
  | POST   | `/api/v1/learning/lessons/:id/select`                 | resume position                                           |
  | POST   | `/api/v1/learning/lessons/:id/steps/:stepId`          | persist step completion                                   |
  | POST   | `/api/v1/learning/lessons/:id/exercises/:id/validate` | validate against real state                               |
  | GET    | `/api/v1/learning/projects/:id/state`                 | live `RepoStateSnapshot` (Visualize tab)                  |

- Gamification (points, badges, leaderboards) is post-MVP: `ProgressEventBus`
  events (`lesson-step-completed`, `exercise-completed`, `lesson-completed`)
  are the extension point (ARCHITECTURE.md §6). No gamification tables are
  created (DATABASE.md no-unnecessary-tables).

## 7. Visualization

- Kinds (`VisualizationSpec.kind`): `commit-graph`, `branch-timeline`,
  `working-tree`, `remote-sync`.
- The Visualize tab renders **actual repository state**: `RepoStateSnapshot`
  from `GET /learning/projects/:id/state` (real git output, parsed by
  `@ezgit/learning-engine`; parsing is separate from rendering). Staged /
  unstaged / untracked panels are derived from porcelain `status` entries.
  When no project is connected the tab says so — it never invents state.
- Visualization components are independent of the terminal implementation and
  of lesson content files.

## 8. Content pipeline (implemented)

1. `content/catalog/*.json` — `paths.json`, `{level}.lessons.json`,
   `commands.json` — are authored as data (docs/LEARNING-SYSTEM.md §2).
2. `@ezgit/learning-engine/catalog.ts` loads them (typed JSON imports),
   validates structure + referential integrity (command ids resolve both
   ways, lesson ids in `relatedLessonIds`/`lessonIds` exist, order is unique
   per path) and memoizes a `ContentCatalog`.
3. CI unit tests (`catalog.spec.ts`) additionally assert: full topic coverage
   per path, **bilingual (EN+FA) presence** in every human-readable field,
   required `commonErrors` on every command, and `riskNotes` on dangerous
   commands.

### How to add a lesson

Add an object to `content/catalog/{level}.lessons.json` with the
`LessonDefinition` schema (`packages/learning-engine/src/content-types.ts`):
`id`, `slug`, `level`, `pathId`, `order`, bilingual `title`/`summary`,
`estimatedMinutes`, `objectives[]`, `explanation`, `whenToUse`, `syntax`,
`examples[{command, explanation, expectedOutput}]`, `steps[{id, title, body,
commandSuggestions?, expectedOutcome?}]`, `exercises[{id, task, hints[],
criteria, validation[]}]`, `commandIds[]`, `commonMistakes[{mistake,
correction}]`, optional `visualization`. Add the id to its path's
`lessonIds` in `paths.json`. Run `pnpm --filter @ezgit/learning-engine test` —
the catalog tests catch missing fields, broken references, and missing
translations.

### How to add a command

Add an object to `content/catalog/commands.json` with the `CommandDefinition`
schema: `id`, `name`, `category` (8 categories), `syntax`, bilingual
`summary`/`explanation`/`whenToUse`, `examples[{command, explanation,
expected}]`, `expectedEffect`, `relatedCommandIds[]`, `commonErrors[{error,
fix}]` (required — `error` is git's verbatim output), `riskNotes[]` for
dangerous commands, `relatedLessonIds[]`. Lessons reference it via
`commandIds`.

## 9. Testing requirements (implemented)

- Schema conformance + referential integrity for every content file
  (`catalog.spec.ts`, `content-schema.spec.ts`).
- Verification-rule unit tests per validation type (`validation.spec.ts`).
- Repository-state parsing tests (`repo-state.spec.ts`).
- Path selection, lesson navigation, progress persistence, exercise
  validation, and both-language coverage (`apps/web` store specs,
  `apps/api/src/learning/learning.service.spec.ts`).
