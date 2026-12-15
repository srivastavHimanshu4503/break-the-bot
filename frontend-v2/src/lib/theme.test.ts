import { describe, expect, it } from 'vitest';

import { DEFAULT_THEME_ID, THEME_REGISTRY, getTheme } from './theme';

describe('getTheme', () => {
  it('returns a registered theme by id', () => {
    expect(getTheme('cyber-cyan')).toBe(THEME_REGISTRY['cyber-cyan']);
  });

  it('falls back to the default theme for an unknown id', () => {
    expect(getTheme('does-not-exist')).toBe(THEME_REGISTRY[DEFAULT_THEME_ID]);
  });

  it('falls back to the default theme when no id is given', () => {
    expect(getTheme()).toBe(THEME_REGISTRY[DEFAULT_THEME_ID]);
  });

  it('has a registered default theme', () => {
    expect(THEME_REGISTRY[DEFAULT_THEME_ID]).toBeDefined();
  });

  it('keys every theme by its own id', () => {
    for (const [key, theme] of Object.entries(THEME_REGISTRY)) {
      expect(theme.id).toBe(key);
    }
  });
});
