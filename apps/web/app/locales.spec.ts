import { describe, expect, it } from 'vitest';

import en from '../i18n/locales/en.json';
import fa from '../i18n/locales/fa.json';
import { collectKeys } from './test-utils';

describe('locale catalogs', () => {
  it('en and fa define exactly the same message keys', () => {
    const enKeys = collectKeys(en as Record<string, unknown>).sort();
    const faKeys = collectKeys(fa as Record<string, unknown>).sort();
    expect(faKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(50);
  });

  it('has no empty translations', () => {
    for (const [key, value] of flatten(fa as Record<string, unknown>)) {
      expect((value as string).trim().length, key).toBeGreaterThan(0);
    }
  });
});

function flatten(obj: Record<string, unknown>, prefix = ''): [string, unknown][] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    return typeof value === 'object' && value !== null
      ? flatten(value as Record<string, unknown>, path)
      : [[path, value] as [string, unknown]];
  });
}
