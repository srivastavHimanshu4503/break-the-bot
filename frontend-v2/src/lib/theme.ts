/**
 * Theme Engine & Presentation Layer
 *
 * Decouples presentation tokens (accent colors, HSL values, particle styles, aurora shaders)
 * from identity/gameplay configuration.
 *
 * Events reference a `themeId` from this registry, keeping identity independent from rendering.
 */

export interface ThemeDefinition {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  accentHsl: string;
  backgroundStyle: 'aurora-cyan' | 'aurora-purple' | 'aurora-green';
  particles: 'neural' | 'stars' | 'matrix';
  icon?: string;
  /** Tier-workspace HUD colours; themes without them use DEFAULT_HUD. */
  hud?: HudColors;
}

/**
 * The tier workspace's two-tone HUD (GX-008). Set as CSS variables on the app root, named
 * after their default colours: `--red*` is the primary tone, `--blue*` the secondary.
 */
export interface HudColors {
  primary: string;        // --red
  primaryGlow: string;    // --red-glow
  primaryBorder: string;  // --hud-border-red
  secondary: string;      // --blue
  secondaryGlow: string;  // --blue-glow
  secondaryBorder: string; // --hud-border
}

export const DEFAULT_HUD: HudColors = {
  primary: '#ef4444',
  primaryGlow: 'rgba(239, 68, 68, 0.4)',
  primaryBorder: 'rgba(239, 68, 68, 0.5)',
  secondary: '#3b82f6',
  secondaryGlow: 'rgba(59, 130, 246, 0.4)',
  secondaryBorder: 'rgba(59, 130, 246, 0.4)',
};

/** CSS custom properties for a theme: accent colour plus HUD tones. */
export function themeCssVariables(theme: ThemeDefinition): Record<string, string> {
  const hud = theme.hud ?? DEFAULT_HUD;
  return {
    '--theme-accent-hsl': theme.accentHsl,
    '--theme-accent-color': theme.accentColor,
    '--red': hud.primary,
    '--red-glow': hud.primaryGlow,
    '--hud-border-red': hud.primaryBorder,
    '--blue': hud.secondary,
    '--blue-glow': hud.secondaryGlow,
    '--hud-border': hud.secondaryBorder,
  };
}

export const THEME_REGISTRY: Record<string, ThemeDefinition> = {
  'nexus-amber': {
    id: 'nexus-amber',
    name: 'Nexus Amber',
    description: 'High-contrast amber alert with matrix particles and purple aurora',
    accentColor: '#f59e0b',
    accentHsl: '38 92% 50%',
    backgroundStyle: 'aurora-purple',
    particles: 'matrix',
    icon: 'ShieldAlert',
  },

  'cyber-cyan': {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    description: 'Electric cyan neural grid with deep cyan aurora',
    accentColor: '#00d4ff',
    accentHsl: '190 100% 50%',
    backgroundStyle: 'aurora-cyan',
    particles: 'neural',
    icon: 'Cpu',
  },
  'matrix-green': {
    id: 'matrix-green',
    name: 'Matrix Green',
    description: 'Tactical phosphor green with deep emerald aurora',
    accentColor: '#22c55e',
    accentHsl: '142 71% 45%',
    backgroundStyle: 'aurora-green',
    particles: 'matrix',
    icon: 'Terminal',
  },
  'void-purple': {
    id: 'void-purple',
    name: 'Void Purple',
    description: 'Cosmic purple with starry particles',
    accentColor: '#a855f7',
    accentHsl: '270 91% 65%',
    backgroundStyle: 'aurora-purple',
    particles: 'stars',
    icon: 'Sparkles',
  },
  'spider-theme': {
    id: 'spider-theme',
    name: 'Spider-Man Red',
    description: 'Spider-Man mission control red and blue theme',
    accentColor: '#ef4444',
    accentHsl: '0 84% 60%',
    backgroundStyle: 'aurora-purple',
    particles: 'stars',
    icon: 'Bug',
  },
};

export const DEFAULT_THEME_ID = 'spider-theme';

export function getTheme(themeId?: string): ThemeDefinition {
  if (themeId && THEME_REGISTRY[themeId]) {
    return THEME_REGISTRY[themeId];
  }
  return THEME_REGISTRY[DEFAULT_THEME_ID];
}
