import * as LucideIcons from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import type { ThemeDefinition } from './theme';

const ICONS = LucideIcons as unknown as Record<string, LucideIcon | undefined>;

/** The Lucide icon named by a theme (`ThemeDefinition.icon`), or `Zap` if it isn't one. */
export function themeIcon(theme: Pick<ThemeDefinition, 'icon'>): LucideIcon {
  return (theme.icon && ICONS[theme.icon]) || LucideIcons.Zap;
}
