import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { eventService } from "@/src/services/eventService";

/** Fetches the current live event (or `null` when there is none). */
export function useEvent() {
  return useQuery({
    queryKey: queryKeys.event,
    queryFn: eventService.getLiveEvent,
  });
}
