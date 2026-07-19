/**
 * Admin leaderboard service — typed boundary to GET /admin/leaderboard (via the `/api/backend`
 * proxy). Reuses the same `Leaderboard` shape as the participant leaderboard (one source of
 * truth). Returns `null` when there is no live event (404) so the page shows an empty state.
 */

import { api, ApiError } from "@/src/lib/apiFetch";
import type { Leaderboard } from "@/src/types/api";

export const adminLeaderboardService = {
  getLeaderboard: async (): Promise<Leaderboard | null> => {
    try {
      return await api.get<Leaderboard>("/admin/leaderboard");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },
};
