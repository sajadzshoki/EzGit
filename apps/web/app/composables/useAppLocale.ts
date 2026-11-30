/**
 * Locale controller — wraps vue-i18n, persists the choice, and keeps <html>
 * attributes (dir / data-locale) in sync (docs/LOCALIZATION.md).
 *
 * `initLocaleSync()` is called once from app.vue; components just read/set.
 */

import { useI18n } from 'vue-i18n';
import { watch } from 'vue';

import { LOCALE_DIRECTION } from '@ezgit/shared-types';
import type { Locale } from '@ezgit/shared-types';
import type { LocalizedText } from '@ezgit/learning-engine';

import { pickLocalized } from '~/utils/localized';

const STORAGE_KEY = 'ezgit-locale';

export function applyLocaleAttributes(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-locale', locale);
  document.documentElement.setAttribute('dir', LOCALE_DIRECTION[locale]);
}

/** Read the persisted locale. localStorage is the app-level source of truth
 * (written first by setLocale); the cookie is the SSR fallback and is also
 * stamped by @nuxtjs/i18n's browser-language detection. */
export function storedLocale(): Locale | null {
  const isStored = (raw: string | null | undefined): raw is Locale => raw === 'en' || raw === 'fa';
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (isStored(raw)) return raw;
  }
  if (typeof document !== 'undefined') {
    const cookie = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith(`${STORAGE_KEY}=`))
      ?.split('=')[1];
    if (isStored(cookie)) return cookie;
  }
  return null;
}

function persistLocale(code: Locale): void {
  if (typeof document !== 'undefined') {
    // Cookie lets @nuxtjs/i18n render the right locale during SSR (no flash).
    document.cookie = `${STORAGE_KEY}=${code}; path=/; max-age=31536000; samesite=lax`;
  }
  if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, code);
}

export function useAppLocale() {
  const i18n = useI18n();

  async function setLocale(code: Locale) {
    // @nuxtjs/i18n's composer method: loads lazy messages + updates its cookie.
    await i18n.setLocale(code);
    applyLocaleAttributes(code);
    persistLocale(code);
  }

  return {
    locale: i18n.locale,
    t: i18n.t,
    /** Content strings use LocalizedText with en fallback. */
    pick: (text: LocalizedText): string => pickLocalized(text, i18n.locale.value as Locale),
    setLocale,
  };
}

/** Call once from app.vue: restores the persisted locale and keeps
 * <html> attrs + storage in sync with vue-i18n. */
export function initLocaleSync(): void {
  const i18n = useI18n();
  const stored = storedLocale();
  const current = i18n.locale.value as Locale;
  const target = stored ?? current;
  applyLocaleAttributes(target);
  if (stored !== null && stored !== current) {
    // Route through the module's setter so lazy messages load too.
    void i18n.setLocale(stored).then(() => applyLocaleAttributes(stored));
  }
  watch(i18n.locale, (value) => {
    const code = value as Locale;
    applyLocaleAttributes(code);
    persistLocale(code);
  });
}
