import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminTierService } from "@/src/services/adminTierService";
import type { UpdateTierPayload } from "@/src/types/api";

/**
 * Updates a tier (PUT /admin/tiers/{id}) and refreshes the event summary on success. Scoped by
 * `eventId` so it knows which summary to invalidate; the tier is identified per-call. Mirrors
 * useAddHint's { tierId, payload } shape.
 */
export function useUpdateTier(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { tierId: string; payload: UpdateTierPayload }) =>
      adminTierService.updateTier(vars.tierId, vars.payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminEventSummary(eventId) });
    },
  });
}
