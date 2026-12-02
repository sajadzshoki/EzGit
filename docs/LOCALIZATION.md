# EZgit — Localization (English & Persian)

**Status:** Phase 0 strategy. `@nuxtjs/i18n` wiring lands with Phase 1;
Persian content authoring ramps in Phase 4.

---

## 1. Languages and direction

| Locale | Language        | Direction | Status                            |
| ------ | --------------- | --------- | --------------------------------- |
| `en`   | English         | LTR       | Source language — always complete |
| `fa`   | Persian (فارسی) | RTL       | MVP target, filled incrementally  |

- `Locale` and `LOCALE_DIRECTION` live in `@ezgit/shared-types` (single source).
- UI direction: `<html dir="ltr|rtl">`, driven by the active locale.
- Adding a locale later = extend the `Locale` union + content keys + fonts
  (documented extension point, ARCHITECTURE.md §6).

## 2. What is localized — and what never is

| Localized                                | Never localized (always LTR, verbatim)                 |
| ---------------------------------------- | ------------------------------------------------------ |
| UI labels, navigation, buttons           | Commands (`git commit -m "…"`)                         |
| Lesson/step prose, explanations          | Syntax templates and placeholders                      |
| Command summaries/when-to-use/risk notes | Output samples, error text from git                    |
| Empty states, help text, emails          | Code, file paths, branch/repo names                    |
| Dates, numbers (in prose)                | Terminal input/output (entire terminal is `dir="ltr"`) |

## 3. Architecture of translation

1. **Static content** (lessons, command catalog): `LocalizedText` objects in
   content files — `{ en: string; fa?: string }`
   (`@ezgit/learning-engine`). Missing `fa` falls back to `en`. Phase 4
   content ships **bilingual**: every human-readable field of all 32 lessons
   and 24 command docs carries both `en` and `fa` (CI-enforced by
   `catalog.spec.ts`). Verbatim strings — commands, syntax, git error text,
   expected terminal output — stay untranslated and LTR (`LessonExample
.expectedOutput` and `CommandCommonError.error` are plain strings for this
   reason); the UI `pick()` helper passes strings through unchanged.
2. **UI strings** (Phase 1): `@nuxtjs/i18n` message catalogs
   (`locales/en.json`, `locales/fa.json`) — no hardcoded user-visible strings
   in components.
3. **Dynamic/API messages**: APIs return stable `ErrorCode`s plus English
   developer messages; the client localizes via the code (never machine-
   translates server messages).

## 4. RTL rules (binding)

- Use **logical CSS properties** exclusively: `inline-start/end`,
  `margin-inline`, `padding-inline`, `inset-inline`, `border-inline`,
  `text-align: start/end`. Physical `left/right` in product styles is a review
  failure (docs/DESIGN-SYSTEM.md §4).
- Layout mirrors automatically: sidebar flips to the right, docs panel to the
  left; terminal stays at the bottom.
- **Code, commands, and the terminal remain LTR** in RTL locales:
  `dir="ltr"` on those subtrees, `unicode-bidi: isolate` on inline command
  runs inside RTL prose.
- Icons with directional meaning (arrows, breadcrumbs) mirror via
  `transform: scaleX(-1)` or logical variants; purely symbolic icons do not.

## 5. Persian typography

- `[data-locale='fa']` switches `--font-family-sans` to a Vazirmatn-first
  stack (implemented in `packages/ui/styles/tokens.css`).
- Line height: `line-height-relaxed` minimum for Persian prose (diacritic and
  descender clearance).
- Numbers: Persian prose uses Persian digits (۰–۹); commands, hashes, paths,
  and version numbers keep Latin digits inside LTR isolates.
- Dates: `Intl.DateTimeFormat` with the active locale; store UTC.

## 6. Translation workflow

1. English is authored first and is the source of truth for meaning.
2. Persian translation: **decision open** — translated English source vs.
   independently authored Persian lessons (ROADMAP.md §Open decisions).
   Recommendation: translate shared structural content; allow native examples
   where culturally clearer.
3. Each content PR with new/changed `en` strings updates `fa` in the same PR
   or files a tracked gap (completeness report, LEARNING-SYSTEM.md §9).
4. Review: native review for `fa`; layout QA in RTL mode (Phase 5 checklist).
5. No machine translation committed without human review.

## 7. Testing & QA requirements

- i18n lint (Phase 1): missing keys in either catalog fail CI once the
  localization freeze starts (Phase 5); before that, warn.
- Visual RTL QA per component; overflow checks for longer Persian strings
  (Persian typically ≈ ±20% length delta vs. English — design buttons with
  flexible width).
- E2E smoke in both locales (Phase 5): onboarding + one lesson + terminal
  render.

## 8. SEO / metadata (Phase 5)

Localized `title`/`description` via i18n head management; `hreflang` alternates
if the marketing surface ships in MVP scope (open — PRD non-goals keep the
landing view inside the product).
