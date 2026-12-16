import { Bug, Zap } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { themeIcon } from './theme-icon';

describe('themeIcon', () => {
  it('returns the Lucide icon named by the theme', () => {
    expect(themeIcon({ icon: 'Bug' })).toBe(Bug);
  });

  it('falls back to Zap for an unknown name', () => {
    expect(themeIcon({ icon: 'NotAnIcon' })).toBe(Zap);
  });

  it('falls back to Zap when the theme has no icon', () => {
    expect(themeIcon({})).toBe(Zap);
  });
});
