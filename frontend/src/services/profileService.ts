/**
 * Profile service — typed boundary to the profile endpoints (via the `/api/backend` proxy).
 * `getProfile` reuses GET /me; `updateDisplayName` PATCHes and returns the updated profile.
 */

import { api } from "@/src/lib/apiFetch";
import type { UserProfile } from "@/src/types/api";

export const profileService = {
  getProfile: (): Promise<UserProfile> => api.get<UserProfile>("/me"),

  updateDisplayName: (displayName: string): Promise<UserProfile> =>
    api.patch<UserProfile>("/me/display-name", { display_name: displayName }),
};
