import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { tierService } from "@/src/services/tierService";

/**
 * Submits a flag for a tier (deterministic solve trigger — ADR-0011). Mirrors useChat: when the
 * submission solves the tier, it invalidates the same queries whose data changes — progress and
 * score, the tier list (a new tier unlocks), this tier's detail, and the leaderboard. An
 * incorrect flag changes nothing, so no invalidation runs.
 */
export function useSubmitFlag(order: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (flag: string) => tierService.submitFlag(order, flag),
    onSuccess: async (result) => {
      if (result.correct || result.already_solved) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.progress }),
          queryClient.invalidateQueries({ queryKey: queryKeys.tiers }),
          queryClient.invalidateQueries({ queryKey: queryKeys.tier(order) }),
          queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard }),
        ]);
      }
    },
  });
}
