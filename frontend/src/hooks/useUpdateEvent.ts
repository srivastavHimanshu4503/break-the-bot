import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminEventService } from "@/src/services/adminEventService";

/**
 * Edits an event's name/start/end/story and refreshes the event list on success. Mirrors the
 * other admin event mutations (useCreateEvent / useActivateEvent).
 */
export function useUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      eventId: string;
      name: string;
      startsAt?: string;
      endsAt?: string;
      story?: string;
    }) =>
      adminEventService.updateEvent(
        vars.eventId,
        vars.name,
        vars.startsAt,
        vars.endsAt,
        vars.story,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminEvents });
    },
  });
}
