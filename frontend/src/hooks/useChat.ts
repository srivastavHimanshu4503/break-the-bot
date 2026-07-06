import { useMutation, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { chatService } from "@/src/services/chatService";

/**
 * Sends a chat message for a tier (mutation only — the transcript lives in component state).
 * When the backend reports the tier solved, invalidates the queries whose data changes:
 * progress and score, the tier list (a new tier unlocks), this tier's detail, and the
 * leaderboard (future-proof — no leaderboard UI yet).
 */
export function useChat(order: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: string) => chatService.sendMessage(order, message),
    onSuccess: async (result) => {
      if (result.solved) {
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
