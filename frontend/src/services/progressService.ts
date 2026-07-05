/**
 * Progress service — typed boundary to GET /me/progress (via the `/api/backend` data proxy).
 *
 * Returns `null` when there is nothing to show — the participant is not enrolled (409) or there
 * is no live event (404) — so the dashboard can render the "enter" or empty state without
 * treating those as errors.
 */

import { api, ApiError } from "@/src/lib/apiFetch";
import type { Progress } from "@/src/types/api";

export const progressService = {
  getProgress: async (): Promise<Progress | null> => {
    try {
      return await api.get<Progress>("/me/progress");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) return null;
      throw err;
    }
  },
};
