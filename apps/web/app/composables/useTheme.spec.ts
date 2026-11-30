import { describe, expect, it } from 'vitest';

import { applyTheme, useTheme } from './useTheme';

describe('useTheme', () => {
  it('applies the data-theme attribute to the document root', () => {
    applyTheme('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    applyTheme('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('toggles between light and dark and persists the choice', () => {
    const { theme, toggleTheme } = useTheme();
    theme.value = 'light';
    toggleTheme();
    expect(theme.value).toBe('dark');
    expect(localStorage.getItem('ezgit-theme')).toBe('dark');
    toggleTheme();
    expect(theme.value).toBe('light');
    expect(localStorage.getItem('ezgit-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
