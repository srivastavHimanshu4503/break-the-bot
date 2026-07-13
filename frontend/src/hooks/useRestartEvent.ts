import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminEventService } from "@/src/services/adminEventService";

/**
 * Restarts an event (resets gameplay progress and re-opens it LIVE). On success refreshes the
 * event list (status changes) and that event's summary. Mirrors useActivateEvent/useEndEvent.
 */
export function useRestartEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => adminEventService.restartEvent(eventId),
    onSuccess: async (_data, eventId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminEvents }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminEventSummary(eventId) }),
      ]);
    },
  });
}
