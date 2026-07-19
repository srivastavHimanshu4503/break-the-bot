import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminEventService } from "@/src/services/adminEventService";

/** Creates a draft event and refreshes the event list on success. */
export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { name: string; startsAt?: string; endsAt?: string; story?: string }) =>
      adminEventService.createEvent(vars.name, vars.startsAt, vars.endsAt, vars.story),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminEvents });
    },
  });
}
