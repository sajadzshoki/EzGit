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

## 6. Progress & validation

- Progress = per user, per lesson, per step (`LessonProgress`,
  docs/DATABASE.md), persisted server-side on each validated step.
- Step validation (Phase 4) runs **repository-state checks** in the sandbox
  (e.g., "a commit exists with message X"), not output scraping where avoidable.
- Practical tasks reference the active project; completion is validated
  against actual git state.
- Gamification (points, badges, leaderboards) is post-MVP: progress events are
  already the extension point (ARCHITECTURE.md §6).

## 7. Visualization

- Kinds (`VisualizationSpec.kind`): `commit-graph`, `branch-timeline`,
  `working-tree`, `remote-sync`.
- Represent **actual repository state** (read via the engine) or explicitly
  labeled modeled fixtures — never ambiguous.
- Visualization components are independent of the terminal implementation and
  of lesson content files.

## 8. Content pipeline (Phase 4)

1. Load `content/**` JSON/Markdown at build/boot.
2. Validate structurally (schema validation — planned: zod or hand-rolled
   typed loader; decision with Phase 4 implementation).
3. Verify referential integrity: step/command ids exist, relatedCommandIds
   resolve, paths reference real lessons, `riskNotes` present where required
   (CI check).
4. Emit the catalog for the API and web (typed via `ContentCatalog`).

The example file `content/examples/git-status.command.json` is kept conformant
by a unit test today (`content-schema.spec.ts`) — the same pattern scales to
the full pipeline.

## 9. Testing requirements

- Schema conformance for every content file (CI).
- Referential integrity checks (CI).
- Verification-rule unit tests per validation type (Phase 4).
- i18n completeness report: which entries lack `fa` (warning-level, not
  blocking, until localization freeze in Phase 5).
