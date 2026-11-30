# EZgit — Design System

**Status:** Phase 0 delivers the **token foundation** (`@ezgit/ui`). Component
library lands in Phase 1 on top of these tokens, driven by the two
authoritative UI reference images (handoff §3).

---

## 1. Design direction

Minimal, balanced, clean, **educational and developer-oriented**. Explicitly
NOT a VS Code clone: no IDE chrome, no file-tree panels, no decorative
gradients, no heavy animation. The visual language from the references:

- Light surfaces with clear hierarchy (page → card → elevated).
- Dense-but-comfortable information rhythm (4px grid, 13–14px body).
- A persistent dark terminal panel across the bottom of the workspace
  (the terminal is dark in **both** themes — a product constant).
- Monospace font for commands, output, code — always LTR.

## 2. Token strategy

**Single source of truth:** `packages/ui/src/tokens.ts` (typed values).
**CSS mirror:** `packages/ui/styles/tokens.css` (custom properties).
**Integrity:** `tokens.spec.ts` enforces theme parity and TS↔CSS sync on every
test run. Never edit one file without the other.

### Naming

- CSS custom property = `--<group>-<key>`, e.g. `--color-accent`,
  `--space-4`, `--layout-terminal-height`.
- Keys are semantic, never literal: `surface-elevated`, not `white-2`;
  `danger`, not `red-500`.
- Components MUST use semantic tokens; raw hex/px values in product UI are a
  review failure.

### Token catalog

**Colors** (`--color-*`, themed):

| Token                                                                                                                                                           | Role                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `background`                                                                                                                                                    | Page background                 |
| `surface`, `surface-elevated`, `surface-sunken`                                                                                                                 | Cards / popovers / wells        |
| `text`, `text-muted`, `text-subtle`, `text-on-accent`                                                                                                           | Text hierarchy                  |
| `border`, `border-muted`, `border-strong`                                                                                                                       | Dividers, inputs, emphasis      |
| `accent`, `accent-hover`, `accent-active`, `accent-soft`, `accent-text`                                                                                         | Brand actions, links, selection |
| `success` / `warning` / `danger` / `info` (+ `-soft`, `-text`)                                                                                                  | Status                          |
| `focus-ring`, `selection`, `overlay`                                                                                                                            | Focus, text selection, scrim    |
| `sidebar-background`, `sidebar-foreground`, `sidebar-muted`, `sidebar-border`                                                                                   | Sidebar                         |
| `terminal-background`, `terminal-foreground`, `terminal-muted`, `terminal-prompt`, `terminal-error`, `terminal-selection`, `terminal-cursor`, `terminal-border` | Terminal panel (always dark)    |

**Typography** (`--font-*`, theme-independent):
`family-sans` (Inter + Vazirmatn fallback), `family-mono` (JetBrains Mono
stack), sizes `xs|sm|md|lg|xl|xxl|xxxl|display` (12px→30px), line heights
`tight|snug|normal|relaxed`, weights `regular|medium|semibold|bold`.
Default body: `--font-size-md` (14px) — balanced density per the references.

**Spacing** (`--space-*`): 4px grid — `1`(4px) `2` `3` `4` `5` `6` `8` `10`
`12` `16`(64px). Prefer these over arbitrary values.

**Radius** (`--radius-*`): `sm` 6px · `md` 8px · `lg` 12px · `xl` 16px · `full`.

**Shadows** (`--shadow-*`, themed): `xs|sm|md|lg` — soft, low-spread elevation
(light) / deeper, darker (dark theme).

**Layout** (`--layout-*`):
`sidebar-width` 16rem · `sidebar-collapsed-width` 4rem · `docs-panel-width`
20rem · `terminal-height` 15rem · `terminal-min-height` 10rem ·
`header-height` 3.5rem · `content-max-width` 90rem · `content-padding` 1.5rem.

**Component states** (`--state-*`, themed): `hover`, `active`, `selected`
overlay tints; `disabled-opacity` 0.5; `focus-ring-width` 2px;
`focus-ring-offset` 2px.

## 3. Theming

- Themes switch via `<html data-theme="light|dark">`; `system` preference is
  resolved client-side before first paint (no flash).
- Light and dark share **one** token set; only values differ. Layout, spacing,
  and typography must be pixel-identical across themes.
- The terminal panel tokens are identical in both themes (always dark).

## 4. RTL / LTR

- Direction via `<html dir="ltr|rtl">` (driven by locale —
  [LOCALIZATION.md](LOCALIZATION.md)).
- **Use logical CSS properties everywhere**: `inline-start/end`,
  `margin-inline`, `padding-inline`, `border-inline`, `text-align: start/end`.
  Physical `left/right` in product styles is a review failure.
- All layout tokens are unit values consumed logically — no mirrored token sets.
- **Code, commands, syntax templates, terminal input/output are always LTR**
  (`dir="ltr"` on those elements), including in Persian UI.

## 5. Typography for Persian

- `[data-locale='fa']` swaps `--font-family-sans` to a Vazirmatn-first stack
  (handled in `tokens.css`).
- Persian text uses `line-height-relaxed` minimum for diacritic clearance.
- Numerals in Persian content: use Persian digits in prose; Latin digits keep
  LTR runs in commands/output (see LOCALIZATION.md §Numbers).

## 6. Component standards (Phase 1+)

- Build reusable components only where real reuse exists; no speculative
  primitives.
- Every interactive component defines states: default, hover, active, focus
  (visible `--color-focus-ring`), disabled (`--state-disabled-opacity`),
  selected where applicable.
- Elevation ladder: page (`background`) → panel (`surface`) → popover/modal
  (`surface-elevated` + `shadow-md`) → terminal (own token family).
- Accessibility: WCAG 2.1 AA contrast for text/status tokens; keyboard focus
  always visible; RTL mirrored layout verified per component.

## 7. Tailwind mapping (Phase 1)

Tailwind theme extension maps utilities to tokens (e.g. `bg-surface`,
`text-muted`, `rounded-lg` → `var(--color-surface)` …). Utilities must be
semantic aliases of tokens — arbitrary values (`bg-[#fff]`) are prohibited in
product code.

## 8. Adding or changing tokens

1. Update `packages/ui/src/tokens.ts` (both themes if themed).
2. Mirror in `packages/ui/styles/tokens.css` (`:root` and `[data-theme='dark']`).
3. Run `pnpm --filter @ezgit/ui test` (parity enforced).
4. Document the token here in the same change.
