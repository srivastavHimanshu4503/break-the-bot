import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminTierService } from "@/src/services/adminTierService";
import type { AddHintPayload } from "@/src/types/api";

/**
 * Adds a hint to a tier and refreshes the event summary on success. Scoped by `eventId` so it
 * knows which summary to invalidate; the tier is identified per-call.
 */
export function useAddHint(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { tierId: string; payload: AddHintPayload }) =>
      adminTierService.addHint(vars.tierId, vars.payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminEventSummary(eventId) });
    },
  });
}
