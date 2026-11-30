# @ezgit/learning-engine

Data-driven learning content model for EZgit: lessons, guided steps, the Git
command documentation catalog, and learning paths.

## Responsibilities

- Own the **content schema** (`src/content-types.ts`): `LessonDefinition`,
  `LessonStep`, `CommandDefinition`, `LearningPath`, `ContentCatalog`.
- Own content conventions: localization via `LocalizedText` (English source,
  Persian incremental), stable ids, risk notes for destructive commands.
- Host the future content pipeline (load + validate JSON/Markdown from
  `content/`, Phase 4) and progress/verification logic.

## Rules

- **Content is data.** Lessons and command docs live as JSON/Markdown files —
  never as hardcoded structures inside Vue components.
- Every human-readable string is `LocalizedText`; code, commands, and output
  samples are always LTR, untranslated.
- Destructive commands (`git reset`, `git rebase`, `git push --force`, …) MUST
  carry `riskNotes` and safe practice scenarios (docs/SECURITY.md).
- This package must not import UI packages or framework code.

## Layout

```text
learning-engine/
├── content/
│   └── examples/          # Conformant sample entries used as authoring references
├── src/
│   ├── content-types.ts   # The schema (source of truth)
│   └── index.ts
└── README.md
```

`content/examples/git-status.command.json` is typechecked and validated by
`src/content-schema.spec.ts`, keeping the example in sync with the schema.
