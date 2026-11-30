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
 * - Layout tokens use rem and logical CSS properties so RTL mirrors cleanly.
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
  background: '#f6f8fa',
  surface: '#ffffff',
  'surface-elevated': '#ffffff',
  'surface-sunken': '#eef1f5',
  text: '#182230',
  'text-muted': '#58677a',
  'text-subtle': '#8794a5',
  'text-on-accent': '#ffffff',
  border: '#dde3ea',
  'border-muted': '#e9edf2',
  'border-strong': '#c2ccd8',
  accent: '#3d6ff2',
  'accent-hover': '#2f5cdb',
  'accent-active': '#274cba',
  'accent-soft': '#e7eefe',
  'accent-text': '#2c56c4',
  success: '#18995e',
  'success-soft': '#dff5e9',
  'success-text': '#117347',
  warning: '#b97b0c',
  'warning-soft': '#fbf0da',
  'warning-text': '#8c5c08',
  danger: '#d23f3f',
  'danger-soft': '#fbe6e6',
  'danger-text': '#ab2f2f',
  info: '#2b7fc4',
  'info-soft': '#e2f0fa',
  'info-text': '#216397',
  'focus-ring': 'rgba(61, 111, 242, 0.45)',
  selection: '#cfe0fd',
  overlay: 'rgba(16, 24, 40, 0.45)',
  'sidebar-background': '#f0f3f7',
  'sidebar-foreground': '#182230',
  'sidebar-muted': '#58677a',
  'sidebar-border': '#dde3ea',
  'terminal-background': '#121926',
  'terminal-foreground': '#d6dfeb',
  'terminal-muted': '#7b8aa0',
  'terminal-prompt': '#5fd69a',
  'terminal-error': '#ff7b72',
  'terminal-selection': '#2a3a52',
  'terminal-cursor': '#d6dfeb',
  'terminal-border': '#222d3d',
};

const darkColors: Record<ColorToken, string> = {
  background: '#0e141d',
  surface: '#151d28',
  'surface-elevated': '#1b2431',
  'surface-sunken': '#101722',
  text: '#e4eaf2',
  'text-muted': '#9aa8b8',
  'text-subtle': '#6b7b8e',
  'text-on-accent': '#ffffff',
  border: '#27313f',
  'border-muted': '#1f2833',
  'border-strong': '#3a4757',
  accent: '#5c8af5',
  'accent-hover': '#73a0ff',
  'accent-active': '#4a76e2',
  'accent-soft': '#1b2740',
  'accent-text': '#8fb0ff',
  success: '#2fb37c',
  'success-soft': '#12281d',
  'success-text': '#5ccf9b',
  warning: '#d99a2b',
  'warning-soft': '#2a2113',
  'warning-text': '#eab765',
  danger: '#e35d5d',
  'danger-soft': '#2c1719',
  'danger-text': '#f28585',
  info: '#4b96d8',
  'info-soft': '#14212e',
  'info-text': '#7cb6e8',
  'focus-ring': 'rgba(92, 138, 245, 0.5)',
  selection: '#2b4270',
  overlay: 'rgba(6, 10, 16, 0.6)',
  'sidebar-background': '#111926',
  'sidebar-foreground': '#e4eaf2',
  'sidebar-muted': '#9aa8b8',
  'sidebar-border': '#27313f',
  // The terminal panel is intentionally dark in both themes (product constant
  // from the UI references): these values are equal across themes by design.
  'terminal-background': '#121926',
  'terminal-foreground': '#d6dfeb',
  'terminal-muted': '#7b8aa0',
  'terminal-prompt': '#5fd69a',
  'terminal-error': '#ff7b72',
  'terminal-selection': '#2a3a52',
  'terminal-cursor': '#d6dfeb',
  'terminal-border': '#222d3d',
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
  'size-sm': '0.8125rem',
  'size-md': '0.875rem',
  'size-lg': '1rem',
  'size-xl': '1.125rem',
  'size-xxl': '1.25rem',
  'size-xxxl': '1.5rem',
  'size-display': '1.875rem',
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
  sm: '6px',
  md: '8px',
  lg: '12px',
  xl: '16px',
  full: '9999px',
};

// ─────────────────────────────────────────────────────────────
// Shadows (themed: dark elevations are deeper/flatter)
// ─────────────────────────────────────────────────────────────

export type ShadowToken = 'xs' | 'sm' | 'md' | 'lg';

const lightShadows: Record<ShadowToken, string> = {
  xs: '0 1px 2px rgba(16, 24, 40, 0.06)',
  sm: '0 1px 3px rgba(16, 24, 40, 0.08), 0 1px 2px rgba(16, 24, 40, 0.04)',
  md: '0 4px 12px rgba(16, 24, 40, 0.1)',
  lg: '0 12px 32px rgba(16, 24, 40, 0.14)',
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
  'sidebar-collapsed-width': '4rem',
  'docs-panel-width': '20rem',
  'terminal-height': '15rem',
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
  hover: 'rgba(24, 34, 48, 0.05)',
  active: 'rgba(24, 34, 48, 0.09)',
  selected: 'rgba(61, 111, 242, 0.12)',
  'disabled-opacity': '0.5',
  'focus-ring-width': '2px',
  'focus-ring-offset': '2px',
};

const darkStates: Record<StateToken, string> = {
  hover: 'rgba(228, 234, 242, 0.06)',
  active: 'rgba(228, 234, 242, 0.1)',
  selected: 'rgba(92, 138, 245, 0.18)',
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
