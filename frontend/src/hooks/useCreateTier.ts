import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminTierService } from "@/src/services/adminTierService";
import type { CreateTierPayload } from "@/src/types/api";

/** Creates a tier (with its objective) and refreshes the event summary on success. */
export function useCreateTier(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTierPayload) => adminTierService.createTier(eventId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminEventSummary(eventId) });
    },
  });
}
