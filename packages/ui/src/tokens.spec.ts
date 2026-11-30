import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  colorTokens,
  cssVar,
  cssVarName,
  layoutTokens,
  radiusTokens,
  shadowTokens,
  spacingTokens,
  stateTokens,
  themes,
  typographyTokens,
} from './tokens.js';

/**
 * Design-token integrity tests (docs/DESIGN-SYSTEM.md):
 * 1. Light and dark themes must define exactly the same token names.
 * 2. styles/tokens.css must mirror tokens.ts exactly (names and values).
 */

const tokensCss = readFileSync(
  fileURLToPath(new URL('../styles/tokens.css', import.meta.url)),
  'utf8',
);

function parseBlock(selector: string): Map<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`${escaped}\\s*\\{([^}]+)\\}`).exec(tokensCss);
  expect(match, `selector ${selector} not found in tokens.css`).toBeTruthy();
  const vars = new Map<string, string>();
  for (const declaration of match![1]!.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    vars.set(declaration[1]!.trim(), declaration[2]!.trim());
  }
  return vars;
}

const rootBlock = parseBlock(':root');
const darkBlock = parseBlock("[data-theme='dark']");

describe('theme parity', () => {
  it('defines identical token names in light and dark colors', () => {
    const lightKeys = Object.keys(colorTokens.light).sort();
    const darkKeys = Object.keys(colorTokens.dark).sort();
    expect(lightKeys).toEqual(darkKeys);
    expect(lightKeys.length).toBeGreaterThan(0);
  });

  it('defines identical token names in light and dark shadows and states', () => {
    expect(Object.keys(shadowTokens.light).sort()).toEqual(Object.keys(shadowTokens.dark).sort());
    expect(Object.keys(stateTokens.light).sort()).toEqual(Object.keys(stateTokens.dark).sort());
  });

  it('has no empty values in any theme', () => {
    for (const theme of themes) {
      for (const [name, value] of Object.entries(colorTokens[theme])) {
        expect(value, `color ${name} (${theme})`).not.toBe('');
      }
    }
  });
});

describe('tokens.css mirrors tokens.ts', () => {
  it('mirrors every light color token in :root', () => {
    for (const [name, value] of Object.entries(colorTokens.light)) {
      expect(rootBlock.get(`color-${name}`), `--color-${name}`).toBe(value);
    }
  });

  it('mirrors every dark color token in [data-theme=dark]', () => {
    for (const [name, value] of Object.entries(colorTokens.dark)) {
      expect(darkBlock.get(`color-${name}`), `--color-${name}`).toBe(value);
    }
  });

  it('mirrors single-value token groups in :root', () => {
    for (const [name, value] of Object.entries(typographyTokens)) {
      expect(rootBlock.get(`font-${name}`), `--font-${name}`).toBe(value);
    }
    for (const [name, value] of Object.entries(spacingTokens)) {
      expect(rootBlock.get(`space-${name}`), `--space-${name}`).toBe(value);
    }
    for (const [name, value] of Object.entries(radiusTokens)) {
      expect(rootBlock.get(`radius-${name}`), `--radius-${name}`).toBe(value);
    }
    for (const [name, value] of Object.entries(layoutTokens)) {
      expect(rootBlock.get(`layout-${name}`), `--layout-${name}`).toBe(value);
    }
  });

  it('mirrors themed shadow and state tokens in both blocks', () => {
    for (const [name, value] of Object.entries(shadowTokens.light)) {
      expect(rootBlock.get(`shadow-${name}`), `--shadow-${name} (light)`).toBe(value);
    }
    for (const [name, value] of Object.entries(shadowTokens.dark)) {
      expect(darkBlock.get(`shadow-${name}`), `--shadow-${name} (dark)`).toBe(value);
    }
    for (const [name, value] of Object.entries(stateTokens.light)) {
      expect(rootBlock.get(`state-${name}`), `--state-${name} (light)`).toBe(value);
    }
    for (const [name, value] of Object.entries(stateTokens.dark)) {
      expect(darkBlock.get(`state-${name}`), `--state-${name} (dark)`).toBe(value);
    }
  });
});

describe('cssVar helpers', () => {
  it('builds custom property references', () => {
    expect(cssVar('color', 'accent')).toBe('var(--color-accent)');
    expect(cssVarName('space', '4')).toBe('--space-4');
    expect(cssVar('state', 'focus-ring-width')).toBe('var(--state-focus-ring-width)');
  });
});
