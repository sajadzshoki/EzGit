import { describe, expect, it } from 'vitest';

import { directionFor, formatRelativeTime, normalizeQuery, pickLocalized } from './localized';

describe('pickLocalized', () => {
  it('returns the requested locale when present', () => {
    expect(pickLocalized({ en: 'hello', fa: 'سلام' }, 'fa')).toBe('سلام');
    expect(pickLocalized({ en: 'hello', fa: 'سلام' }, 'en')).toBe('hello');
  });

  it('falls back to English when the translation is missing', () => {
    expect(pickLocalized({ en: 'hello' }, 'fa')).toBe('hello');
  });
});

describe('directionFor', () => {
  it('maps locales to writing directions (RTL/LTR)', () => {
    expect(directionFor('en')).toBe('ltr');
    expect(directionFor('fa')).toBe('rtl');
  });
});

describe('normalizeQuery', () => {
  it('trims and lowercases', () => {
    expect(normalizeQuery('  Git Commit ')).toBe('git commit');
    expect(normalizeQuery('')).toBe('');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-11-30T12:00:00Z');

  it('formats minutes, hours, and days', () => {
    expect(formatRelativeTime('2026-11-30T11:58:00Z', 'en', now)).toContain('minute');
    expect(formatRelativeTime('2026-11-30T09:00:00Z', 'en', now)).toContain('hour');
    expect(formatRelativeTime('2026-11-28T12:00:00Z', 'en', now)).toContain('day');
  });
});
