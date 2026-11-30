/**
 * Platform-level primitives shared by every module.
 */

/** Supported UI locales. English is the source language; Persian ships in MVP. */
export type Locale = 'en' | 'fa';

/** All supported locales, for iteration in i18n tooling. */
export const SUPPORTED_LOCALES = ['en', 'fa'] as const satisfies readonly Locale[];

/** Writing direction of a locale. Code, commands and terminal output always stay LTR. */
export type Direction = 'ltr' | 'rtl';

/** Locale → direction map. See docs/LOCALIZATION.md. */
export const LOCALE_DIRECTION = {
  en: 'ltr',
  fa: 'rtl',
} as const satisfies Record<Locale, Direction>;

/** Theme preference; `system` follows the OS setting. */
export type ThemePreference = 'light' | 'dark' | 'system';

/** Concrete themes after resolving `system`. */
export type ResolvedTheme = 'light' | 'dark';

/** Self-declared user skill level; recommends a learning path, never restricts access. */
export type UserLevel = 'beginner' | 'intermediate' | 'advanced';
