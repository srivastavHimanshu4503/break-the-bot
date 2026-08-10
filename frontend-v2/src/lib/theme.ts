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
  'spider-theme': {
    id: 'spider-theme',
    name: 'Spider Red',
    description: 'Heroic red and blue theme for Spider-Man event',
    accentColor: '#e23636',
    accentHsl: '0 76% 55%',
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
