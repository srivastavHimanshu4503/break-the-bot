/**
 * Tier service — typed boundary to the tier endpoints (via the `/api/backend` data proxy).
 *
 * Status mapping:
 *   - getTiers 404 (no live event) / 409 (not enrolled) → `[]` (the dashboard shows tiers only
 *     when enrolled anyway; an empty list is not an error).
 *   - getTier and revealHint do NOT swallow errors — the tier page must distinguish 403 (locked),
 *     404 (not found), 409 (not enrolled), and 5xx to react correctly, so ApiError propagates.
 */

import { api, ApiError } from "@/src/lib/apiFetch";
import type {
  ParticipantTier,
  RevealedHint,
  SubmitFlagResponse,
  TierDetail,
} from "@/src/types/api";

export const tierService = {
  getTiers: async (): Promise<ParticipantTier[]> => {
    try {
      return await api.get<ParticipantTier[]>("/tiers");
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) return [];
      throw err;
    }
  },

  getTier: (order: number): Promise<TierDetail> => api.get<TierDetail>(`/tiers/${order}`),

  revealHint: (tierId: string, hintId: string): Promise<RevealedHint> =>
    api.post<RevealedHint>(`/tiers/${tierId}/hints/${hintId}/reveal`),

  submitFlag: (order: number, flag: string): Promise<SubmitFlagResponse> =>
    api.post<SubmitFlagResponse>(`/tiers/${order}/submit`, { flag }),
};
