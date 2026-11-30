# @ezgit/config

Shared build and tooling configuration for the EZgit monorepo.

## Contents

| File                    | Purpose                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `tsconfig/base.json`    | Strict TypeScript baseline shared by every package and app.                                             |
| `tsconfig/library.json` | Preset for publishable/workspace libraries (`packages/*`): ESM (NodeNext), declarations, `dist` output. |
| `tsconfig/node.json`    | Preset for Node.js services (`apps/api`, `apps/execution-worker`).                                      |

## Usage

Reference presets with a relative `extends` path so tooling resolution never
depends on workspace linking:

```json
{
  "extends": "../../packages/config/tsconfig/library.json",
  "compilerOptions": {
    "noEmit": true
  },
  "include": ["src"]
}
```

## Conventions

- `base.json` enforces `strict` plus `noUncheckedIndexedAccess`,
  `noImplicitOverride`, `noImplicitReturns`, `isolatedModules`, and
  `verbatimModuleSyntax`. Do not weaken these flags in downstream configs
  without a documented decision.
- Libraries are ESM (`"type": "module"`) with `NodeNext` resolution, so
  relative imports must carry an explicit `.js` extension.
- The web app (Nuxt) keeps its framework-generated tsconfig in Phase 1 and
  may extend `base.json` for shared strictness settings.

Future contents (not introduced in Phase 0): shared Tailwind preset,
shared Vitest presets, shared ESLint overrides per framework.
