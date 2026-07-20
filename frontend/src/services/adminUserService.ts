/**
 * Admin user service — typed boundary to the admin user endpoints (via the `/api/backend`
 * proxy). Targets `/admin/*`, distinct from the participant-facing services. Errors are NOT
 * swallowed: the create form distinguishes 409 (username / display-name taken) and other
 * statuses via the propagated ApiError.
 */

import { api } from "@/src/lib/apiFetch";
import type { CreatedParticipant, AdminUserRow } from "@/src/types/api";

export const adminUserService = {
  listParticipants: (): Promise<AdminUserRow[]> => api.get<AdminUserRow[]>("/admin/users"),

  createParticipant: (username: string, displayName?: string): Promise<CreatedParticipant> =>
    api.post<CreatedParticipant>("/admin/users", {
      username,
      // Omit when blank so the backend applies its default (display name = username).
      display_name: displayName && displayName.trim() ? displayName : undefined,
    }),
};
