import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminEventService } from "@/src/services/adminEventService";

/** Ends an event (→ ended) and refreshes the event list on success. */
export function useEndEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => adminEventService.endEvent(eventId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminEvents });
    },
  });
}
