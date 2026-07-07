/**
 * Admin tier service — typed boundary to the admin tier/hint endpoints (via the `/api/backend`
 * proxy). Uses only the existing authoring endpoints: event summary, create tier, add hint.
 * Errors propagate as ApiError so the page can surface friendly backend messages (e.g. a 409
 * duplicate tier/hint order).
 */

import { api } from "@/src/lib/apiFetch";
import type {
  AddHintPayload,
  AdminEventSummary,
  AdminHint,
  AdminTier,
  CreateTierPayload,
} from "@/src/types/api";

export const adminTierService = {
  getEventSummary: (eventId: string): Promise<AdminEventSummary> =>
    api.get<AdminEventSummary>(`/admin/events/${eventId}/summary`),

  createTier: (eventId: string, payload: CreateTierPayload): Promise<AdminTier> =>
    api.post<AdminTier>(`/admin/events/${eventId}/tiers`, payload),

  addHint: (tierId: string, payload: AddHintPayload): Promise<AdminHint> =>
    api.post<AdminHint>(`/admin/tiers/${tierId}/hints`, payload),
};
