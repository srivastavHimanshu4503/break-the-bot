import { describe, expect, it } from 'vitest';

import { DEFAULT_HUD, DEFAULT_THEME_ID, THEME_REGISTRY, getTheme, themeCssVariables } from './theme';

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

describe('themeCssVariables', () => {
  it('sets the accent and the default HUD tones (the values index.css used to hard-code)', () => {
    const theme = getTheme('spider-theme');

    expect(themeCssVariables(theme)).toEqual({
      '--theme-accent-hsl': theme.accentHsl,
      '--theme-accent-color': theme.accentColor,
      '--red': '#ef4444',
      '--red-glow': 'rgba(239, 68, 68, 0.4)',
      '--hud-border-red': 'rgba(239, 68, 68, 0.5)',
      '--blue': '#3b82f6',
      '--blue-glow': 'rgba(59, 130, 246, 0.4)',
      '--hud-border': 'rgba(59, 130, 246, 0.4)',
    });
  });

  it("uses a theme's own HUD tones when it defines them", () => {
    const theme = { ...getTheme('matrix-green'), hud: { ...DEFAULT_HUD, primary: '#22c55e', secondaryBorder: 'lime' } };

    expect(themeCssVariables(theme)).toMatchObject({ '--red': '#22c55e', '--hud-border': 'lime' });
  });
});
