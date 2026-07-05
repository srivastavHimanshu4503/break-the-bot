/**
 * Event service — typed boundary to the event endpoints (via the `/api/backend` data proxy).
 *
 * The service also encodes the two "not an error" cases so hooks/pages stay simple:
 *   - GET /event 404 (no live event) → `null`
 *   - POST /event/enter 409 (already enrolled) → treated as success
 */

import { api, ApiError } from "@/src/lib/apiFetch";
import type { EventInfo } from "@/src/types/api";

export const eventService = {
  getLiveEvent: async (): Promise<EventInfo | null> => {
    try {
      return await api.get<EventInfo>("/event");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },

  enterEvent: async (): Promise<void> => {
    try {
      await api.post<unknown>("/event/enter");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) return; // already enrolled → success
      throw err;
    }
  },
};
