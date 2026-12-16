import { createElement } from 'react';
import type { LucideProps } from 'lucide-react';

import { useEventConfig } from '@/lib/experience-context';
import { getTheme } from '@/lib/theme';
import { themeIcon } from '@/lib/theme-icon';

/** The live event theme's icon (it follows the event's `themeId`). */
export function EventThemeIcon(props: LucideProps) {
  const { themeId } = useEventConfig();
  return createElement(themeIcon(getTheme(themeId)), props);
}

/** The event's uploaded logo when it has one, otherwise its theme icon. */
export function EventMark({ size = 20 }: { size?: number }) {
  const { logoUrl, branding } = useEventConfig();
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={branding.organizationName}
        style={{ height: size }}
        className="w-auto max-w-[120px] object-contain"
      />
    );
  }
  return <EventThemeIcon size={size} />;
}
