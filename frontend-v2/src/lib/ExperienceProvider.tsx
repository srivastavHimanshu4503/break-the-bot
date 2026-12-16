/**
 * Loads the live event's experience pack and provides it to the whole app (ADR-0014).
 *
 * - `GET /experience` is public, so the login page shows the event's pack too.
 * - A cached pack (localStorage) renders at once and is refreshed in the background.
 * - It is re-fetched every LIVE_REFRESH_INTERVAL_MS, so an admin's edit reaches open pages.
 * - With no live event, or if the request fails, the base pack is used.
 */

import { useQuery } from '@tanstack/react-query';
import { useMemo, type ReactNode } from 'react';

import { LIVE_REFRESH_INTERVAL_MS } from '@/lib/constants';
import { buildEventConfig } from '@/lib/event-config';
import { EventConfigContext } from '@/lib/experience-context';
import { fetchLiveExperience, readCachedExperience } from '@/lib/live-experience';

export function ExperienceProvider({ children }: { children: ReactNode }) {
  const query = useQuery({
    queryKey: ['experience'],
    queryFn: fetchLiveExperience,
    initialData: readCachedExperience,
    initialDataUpdatedAt: 0, // cached data is shown at once but always re-fetched
    refetchInterval: LIVE_REFRESH_INTERVAL_MS,
    retry: false,
  });

  const experience = query.data?.experience ?? null;
  const config = useMemo(() => buildEventConfig(experience), [experience]);

  // First visit only: wait briefly for the pack instead of flashing the default one.
  if (query.isPending) return null;

  return <EventConfigContext.Provider value={config}>{children}</EventConfigContext.Provider>;
}
