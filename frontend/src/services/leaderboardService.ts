/**
 * Leaderboard service — typed boundary to GET /leaderboard (via the `/api/backend` proxy).
 * Returns `null` when there is no live event (404) so the page shows an empty state, not an
 * error.
 */

import { api, ApiError } from "@/src/lib/apiFetch";
import type { Leaderboard } from "@/src/types/api";

export const leaderboardService = {
  getLeaderboard: async (): Promise<Leaderboard | null> => {
    try {
      return await api.get<Leaderboard>("/leaderboard");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },
};
