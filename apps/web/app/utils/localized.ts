/**
 * Locale helpers shared across content pickers and direction handling.
 * Keep pure — no Nuxt/Vue imports (unit-tested directly).
 */

import type { LocalizedText } from '@ezgit/learning-engine';
import { LOCALE_DIRECTION } from '@ezgit/shared-types';
import type { Direction, Locale } from '@ezgit/shared-types';

/** Picks the best translation with English fallback (docs/LOCALIZATION.md). */
export function pickLocalized(text: LocalizedText, locale: Locale): string {
  return text[locale] ?? text.en;
}

/** Writing direction for a locale. */
export function directionFor(locale: Locale): Direction {
  return LOCALE_DIRECTION[locale];
}

/** Normalizes a free-text query for command search. */
export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

/** Locale-aware relative time ("2 minutes ago") for activity summaries. */
export function formatRelativeTime(
  iso: string,
  locale: string = 'en',
  now: Date = new Date(),
): string {
  const diffMs = now.getTime() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.round(diffMs / 60_000));
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (minutes < 1) return rtf.format(-0, 'minute');
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  return rtf.format(-Math.round(hours / 24), 'day');
}
