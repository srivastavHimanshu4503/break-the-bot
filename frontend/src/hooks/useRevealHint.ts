import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { tierService } from "@/src/services/tierService";

/**
 * Reveals a hint. On success it invalidates the tier detail (so the hint text appears), the
 * tier list, and progress (future-proof: revealing affects the score obtainable on solve).
 */
export function useRevealHint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { tierId: string; hintId: string }) =>
      tierService.revealHint(vars.tierId, vars.hintId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.tierRoot }), // all tier details
        queryClient.invalidateQueries({ queryKey: queryKeys.tiers }),
        queryClient.invalidateQueries({ queryKey: queryKeys.progress }),
      ]);
    },
  });
}
