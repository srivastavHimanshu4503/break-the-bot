import { createContext, useContext } from 'react';

import { eventConfig, type EventConfig } from '@/lib/event-config';

/** The live event's resolved experience. Defaults to the base pack outside a provider. */
export const EventConfigContext = createContext<EventConfig>(eventConfig);

export function useEventConfig(): EventConfig {
  return useContext(EventConfigContext);
}
