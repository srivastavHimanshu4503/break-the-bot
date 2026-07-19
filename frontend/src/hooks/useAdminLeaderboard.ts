import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { adminLeaderboardService } from "@/src/services/adminLeaderboardService";

/**
 * Fetches the live event's leaderboard for the admin view, polling every 15s (paused when the
 * tab is hidden). Same ranking as the participant leaderboard — different endpoint/query key.
 */
export function useAdminLeaderboard() {
  return useQuery({
    queryKey: queryKeys.adminLeaderboard,
    queryFn: adminLeaderboardService.getLeaderboard,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
}
