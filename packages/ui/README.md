# @ezgit/ui

Design system foundation for EZgit. Phase 0 delivers the **token layer**;
reusable Vue components land in Phase 1 on top of these tokens.

## Contents

| Path                 | Purpose                                                             |
| -------------------- | ------------------------------------------------------------------- |
| `src/tokens.ts`      | Source of truth: every semantic token, typed, light + dark values.  |
| `styles/tokens.css`  | CSS custom-property mirror (imported by the web app global styles). |
| `src/tokens.spec.ts` | Integrity tests: theme parity + TS/CSS sync.                        |

## Token groups

| Group  | CSS prefix  | Themed | Examples                                     |
| ------ | ----------- | ------ | -------------------------------------------- |
| color  | `--color-`  | ✅     | `--color-accent`, `--color-surface-elevated` |
| font   | `--font-`   | ❌¹    | `--font-family-mono`, `--font-size-md`       |
| space  | `--space-`  | ❌     | `--space-4` (4px grid)                       |
| radius | `--radius-` | ❌     | `--radius-lg`                                |
| shadow | `--shadow-` | ✅     | `--shadow-md`                                |
| layout | `--layout-` | ❌     | `--layout-terminal-height`                   |
| state  | `--state-`  | ✅²    | `--state-hover`, `--state-focus-ring-width`  |

¹ The Persian locale overrides `--font-family-sans` under `[data-locale='fa']`.
² `disabled-opacity`, `focus-ring-width`, `focus-ring-offset` hold identical
values in both themes by design (as do the always-dark terminal tokens).

## Rules

- Components use semantic tokens only — no raw hex/px values in product UI.
- Themes switch via `data-theme` on `<html>`; direction via `dir`.
- RTL: use logical CSS properties (`inline-start/end`, `padding-inline`, …).
  Code, commands, and terminal content remain LTR always.
- Adding a token = update `tokens.ts` AND `tokens.css` (tests enforce this),
  and document it in `docs/DESIGN-SYSTEM.md`.

## Usage

```ts
import { cssVar, colorTokens } from '@ezgit/ui';

const accent = cssVar('color', 'accent'); // 'var(--color-accent)'
```

```css
@import '@ezgit/ui/styles/tokens.css';

.button-primary {
  background: var(--color-accent);
  color: var(--color-text-on-accent);
  border-radius: var(--radius-md);
  padding-inline: var(--space-4);
}
```
