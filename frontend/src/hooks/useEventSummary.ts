import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminTierService } from "@/src/services/adminTierService";

/** Fetches an event's full authoring summary (event + tiers + objectives + hints). */
export function useEventSummary(eventId: string) {
  return useQuery({
    queryKey: queryKeys.adminEventSummary(eventId),
    queryFn: () => adminTierService.getEventSummary(eventId),
    enabled: Boolean(eventId),
  });
}
