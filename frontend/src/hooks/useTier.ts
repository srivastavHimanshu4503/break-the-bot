import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { tierService } from "@/src/services/tierService";

/**
 * Fetches one unlocked tier's detail. Errors are NOT swallowed so the page can react to
 * 403 (locked), 404 (not found), 409 (not enrolled), and 5xx. `enabled` guards a bad order.
 */
export function useTier(order: number) {
  return useQuery({
    queryKey: queryKeys.tier(order),
    queryFn: () => tierService.getTier(order),
    enabled: Number.isInteger(order) && order > 0,
    retry: false,
  });
}
