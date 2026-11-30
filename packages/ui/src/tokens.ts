/**
 * EZgit design tokens — source of truth.
 *
 * This file defines every semantic design token. The CSS custom-property
 * mirror lives in `styles/tokens.css` and MUST stay in sync — enforced by
 * `tokens.spec.ts`, which compares both representations.
 *
 * Rules (docs/DESIGN-SYSTEM.md):
 * - Components consume SEMANTIC tokens only (`color-accent`, never a raw hex).
 * - Token keys are kebab-case and match CSS custom property suffixes exactly:
 *   key `surface-elevated` in group `color` → `--color-surface-elevated`.
 * - Themes share one token set; only values differ between light and dark.
 * - Values are calibrated against the official UI reference images
 *   (docs/references/ui/) — brand is green, body text 16px, cards 14–20px radii.
 */

export const themes = ['light', 'dark'] as const;
export type ThemeName = (typeof themes)[number];

// ─────────────────────────────────────────────────────────────
// Colors
// ─────────────────────────────────────────────────────────────

export type ColorToken =
  | 'background'
  | 'surface'
  | 'surface-elevated'
  | 'surface-sunken'
  | 'text'
  | 'text-muted'
  | 'text-subtle'
  | 'text-on-accent'
  | 'border'
  | 'border-muted'
  | 'border-strong'
  | 'accent'
  | 'accent-hover'
  | 'accent-active'
  | 'accent-soft'
  | 'accent-text'
  | 'success'
  | 'success-soft'
  | 'success-text'
  | 'warning'
  | 'warning-soft'
  | 'warning-text'
  | 'danger'
  | 'danger-soft'
  | 'danger-text'
  | 'info'
  | 'info-soft'
  | 'info-text'
  | 'focus-ring'
  | 'selection'
  | 'overlay'
  | 'sidebar-background'
  | 'sidebar-foreground'
  | 'sidebar-muted'
  | 'sidebar-border'
  | 'terminal-background'
  | 'terminal-foreground'
  | 'terminal-muted'
  | 'terminal-prompt'
  | 'terminal-error'
  | 'terminal-selection'
  | 'terminal-cursor'
  | 'terminal-border';

const lightColors: Record<ColorToken, string> = {
  background: '#f7f8fa',
  surface: '#ffffff',
  'surface-elevated': '#ffffff',
  'surface-sunken': '#eef1f5',
  text: '#17202b',
  'text-muted': '#5b6572',
  'text-subtle': '#8a94a0',
  'text-on-accent': '#ffffff',
  border: '#e2e6ec',
  'border-muted': '#edf0f4',
  'border-strong': '#c9d1da',
  accent: '#16a34a',
  'accent-hover': '#15803d',
  'accent-active': '#146633',
  'accent-soft': '#dcfce7',
  'accent-text': '#15803d',
  success: '#16a34a',
  'success-soft': '#dcfce7',
  'success-text': '#15803d',
  warning: '#d97706',
  'warning-soft': '#fef3c7',
  'warning-text': '#b45309',
  danger: '#dc2626',
  'danger-soft': '#fee2e2',
  'danger-text': '#b91c1c',
  info: '#2563eb',
  'info-soft': '#dbeafe',
  'info-text': '#1d4ed8',
  'focus-ring': 'rgba(34, 197, 94, 0.45)',
  selection: '#bbf7d0',
  overlay: 'rgba(15, 23, 42, 0.45)',
  'sidebar-background': '#ffffff',
  'sidebar-foreground': '#17202b',
  'sidebar-muted': '#5b6572',
  'sidebar-border': '#e2e6ec',
  'terminal-background': '#0f1319',
  'terminal-foreground': '#d7dde5',
  'terminal-muted': '#7c8695',
  'terminal-prompt': '#22c55e',
  'terminal-error': '#f87171',
  'terminal-selection': '#263140',
  'terminal-cursor': '#d7dde5',
  'terminal-border': '#242c37',
};

const darkColors: Record<ColorToken, string> = {
  background: '#0e141d',
  surface: '#161e2a',
  'surface-elevated': '#1c2634',
  'surface-sunken': '#111823',
  text: '#e6ecf3',
  'text-muted': '#9aa8b8',
  'text-subtle': '#6b7b8e',
  'text-on-accent': '#ffffff',
  border: '#27313f',
  'border-muted': '#1f2833',
  'border-strong': '#3a4757',
  accent: '#22c55e',
  'accent-hover': '#2fd36c',
  'accent-active': '#16a34a',
  'accent-soft': '#12291c',
  'accent-text': '#4ade80',
  success: '#22c55e',
  'success-soft': '#12291c',
  'success-text': '#4ade80',
  warning: '#f59e0b',
  'warning-soft': '#2c2110',
  'warning-text': '#fbbf24',
  danger: '#ef4444',
  'danger-soft': '#2c1618',
  'danger-text': '#f87171',
  info: '#60a5fa',
  'info-soft': '#14213a',
  'info-text': '#93c5fd',
  'focus-ring': 'rgba(74, 222, 128, 0.5)',
  selection: '#1a4d33',
  overlay: 'rgba(0, 0, 0, 0.6)',
  'sidebar-background': '#0e141d',
  'sidebar-foreground': '#e6ecf3',
  'sidebar-muted': '#9aa8b8',
  'sidebar-border': '#27313f',
  // The terminal panel is intentionally dark in both themes (product constant
  // from the UI references): these values are equal across themes by design.
  'terminal-background': '#0f1319',
  'terminal-foreground': '#d7dde5',
  'terminal-muted': '#7c8695',
  'terminal-prompt': '#22c55e',
  'terminal-error': '#f87171',
  'terminal-selection': '#263140',
  'terminal-cursor': '#d7dde5',
  'terminal-border': '#242c37',
};

export const colorTokens: Record<ThemeName, Record<ColorToken, string>> = {
  light: lightColors,
  dark: darkColors,
};

// ─────────────────────────────────────────────────────────────
// Typography
// ─────────────────────────────────────────────────────────────

export type TypographyToken =
  | 'family-sans'
  | 'family-mono'
  | 'size-xs'
  | 'size-sm'
  | 'size-md'
  | 'size-lg'
  | 'size-xl'
  | 'size-xxl'
  | 'size-xxxl'
  | 'size-display'
  | 'line-height-tight'
  | 'line-height-snug'
  | 'line-height-normal'
  | 'line-height-relaxed'
  | 'weight-regular'
  | 'weight-medium'
  | 'weight-semibold'
  | 'weight-bold';

/**
 * Persian typography (docs/LOCALIZATION.md): when `[data-locale='fa']` is set,
 * `family-sans` is overridden with Vazirmatn-first stack in tokens.css.
 * Code, commands, and terminal output always use `family-mono` and stay LTR.
 */
export const typographyTokens: Record<TypographyToken, string> = {
  'family-sans': "'Inter', 'Vazirmatn', system-ui, -apple-system, 'Segoe UI', sans-serif",
  'family-mono':
    "'JetBrains Mono', 'Fira Code', ui-monospace, 'Cascadia Code', Consolas, monospace",
  'size-xs': '0.75rem',
  'size-sm': '0.875rem',
  'size-md': '1rem',
  'size-lg': '1.125rem',
  'size-xl': '1.25rem',
  'size-xxl': '1.5rem',
  'size-xxxl': '1.875rem',
  'size-display': '2.25rem',
  'line-height-tight': '1.25',
  'line-height-snug': '1.375',
  'line-height-normal': '1.5',
  'line-height-relaxed': '1.65',
  'weight-regular': '400',
  'weight-medium': '500',
  'weight-semibold': '600',
  'weight-bold': '700',
};

// ─────────────────────────────────────────────────────────────
// Spacing (4px grid)
// ─────────────────────────────────────────────────────────────

export type SpacingToken = '1' | '2' | '3' | '4' | '5' | '6' | '8' | '10' | '12' | '16';

export const spacingTokens: Record<SpacingToken, string> = {
  '1': '0.25rem',
  '2': '0.5rem',
  '3': '0.75rem',
  '4': '1rem',
  '5': '1.25rem',
  '6': '1.5rem',
  '8': '2rem',
  '10': '2.5rem',
  '12': '3rem',
  '16': '4rem',
};

// ─────────────────────────────────────────────────────────────
// Border radius
// ─────────────────────────────────────────────────────────────

export type RadiusToken = 'sm' | 'md' | 'lg' | 'xl' | 'full';

export const radiusTokens: Record<RadiusToken, string> = {
  sm: '8px',
  md: '10px',
  lg: '14px',
  xl: '20px',
  full: '9999px',
};

// ─────────────────────────────────────────────────────────────
// Shadows (themed: dark elevations are deeper/flatter)
// ─────────────────────────────────────────────────────────────

export type ShadowToken = 'xs' | 'sm' | 'md' | 'lg';

const lightShadows: Record<ShadowToken, string> = {
  xs: '0 1px 2px rgba(16, 24, 40, 0.05)',
  sm: '0 1px 3px rgba(16, 24, 40, 0.07), 0 1px 2px rgba(16, 24, 40, 0.04)',
  md: '0 4px 14px rgba(16, 24, 40, 0.08)',
  lg: '0 16px 40px rgba(16, 24, 40, 0.12)',
};

const darkShadows: Record<ShadowToken, string> = {
  xs: '0 1px 2px rgba(0, 0, 0, 0.4)',
  sm: '0 1px 3px rgba(0, 0, 0, 0.45), 0 1px 2px rgba(0, 0, 0, 0.3)',
  md: '0 4px 12px rgba(0, 0, 0, 0.5)',
  lg: '0 12px 32px rgba(0, 0, 0, 0.55)',
};

export const shadowTokens: Record<ThemeName, Record<ShadowToken, string>> = {
  light: lightShadows,
  dark: darkShadows,
};

// ─────────────────────────────────────────────────────────────
// Layout dimensions
// ─────────────────────────────────────────────────────────────

export type LayoutToken =
  | 'sidebar-width'
  | 'sidebar-collapsed-width'
  | 'docs-panel-width'
  | 'terminal-height'
  | 'terminal-min-height'
  | 'header-height'
  | 'content-max-width'
  | 'content-padding';

export const layoutTokens: Record<LayoutToken, string> = {
  'sidebar-width': '16rem',
  'sidebar-collapsed-width': '4.5rem',
  'docs-panel-width': '22rem',
  'terminal-height': '15.5rem',
  'terminal-min-height': '10rem',
  'header-height': '3.5rem',
  'content-max-width': '90rem',
  'content-padding': '1.5rem',
};

// ─────────────────────────────────────────────────────────────
// Component states
// ─────────────────────────────────────────────────────────────

export type StateToken =
  'hover' | 'active' | 'selected' | 'disabled-opacity' | 'focus-ring-width' | 'focus-ring-offset';

const lightStates: Record<StateToken, string> = {
  hover: 'rgba(23, 32, 43, 0.05)',
  active: 'rgba(23, 32, 43, 0.09)',
  selected: 'rgba(22, 163, 74, 0.12)',
  'disabled-opacity': '0.5',
  'focus-ring-width': '2px',
  'focus-ring-offset': '2px',
};

const darkStates: Record<StateToken, string> = {
  hover: 'rgba(230, 236, 243, 0.06)',
  active: 'rgba(230, 236, 243, 0.1)',
  selected: 'rgba(34, 197, 94, 0.16)',
  'disabled-opacity': '0.5',
  'focus-ring-width': '2px',
  'focus-ring-offset': '2px',
};

export const stateTokens: Record<ThemeName, Record<StateToken, string>> = {
  light: lightStates,
  dark: darkStates,
};

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

/** CSS group prefixes: token key + group → custom property name. */
export const tokenGroups = {
  color: 'color',
  font: 'font',
  space: 'space',
  radius: 'radius',
  shadow: 'shadow',
  layout: 'layout',
  state: 'state',
} as const;

export type TokenGroup = (typeof tokenGroups)[keyof typeof tokenGroups];

/** `cssVar('color', 'accent')` → `var(--color-accent)`. */
export function cssVar(group: TokenGroup, name: string): string {
  return `var(--${group}-${name})`;
}

/** Full custom-property name without the `var()` wrapper. */
export function cssVarName(group: TokenGroup, name: string): string {
  return `--${group}-${name}`;
}
