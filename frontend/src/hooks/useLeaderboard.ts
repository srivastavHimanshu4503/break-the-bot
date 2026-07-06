import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/src/hooks/keys";
import { leaderboardService } from "@/src/services/leaderboardService";

/**
 * Fetches the live event's leaderboard, polling every 15s. `refetchIntervalInBackground: false`
 * (the default) pauses polling when the tab is hidden, and the query only exists while the
 * leaderboard page is mounted — so polling runs only while the page is active. No WebSockets.
 */
export function useLeaderboard() {
  return useQuery({
    queryKey: queryKeys.leaderboard,
    queryFn: leaderboardService.getLeaderboard,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
}
