import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { eventService } from "@/src/services/eventService";

/**
 * Enrolls the participant in the live event. On success (including an already-enrolled 409,
 * which the service treats as success) it invalidates the event and progress queries so the
 * dashboard re-renders in the enrolled state.
 */
export function useEnterEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => eventService.enterEvent(),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.event }),
        queryClient.invalidateQueries({ queryKey: queryKeys.progress }),
      ]);
    },
  });
}
