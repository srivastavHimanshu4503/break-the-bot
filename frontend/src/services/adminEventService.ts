/**
 * Admin event service — typed boundary to the admin event endpoints (via the `/api/backend`
 * proxy). Uses only the existing lifecycle endpoints: list, create (draft), activate (→ live),
 * end (→ ended). Errors propagate as ApiError so the page can surface friendly backend details
 * (e.g. 409 "Another event is already live."). Responses reuse the existing `EventInfo` DTO.
 */

import { api } from "@/src/lib/apiFetch";
import type { EventInfo } from "@/src/types/api";

export const adminEventService = {
  listEvents: (): Promise<EventInfo[]> => api.get<EventInfo[]>("/admin/events"),

  createEvent: (
    name: string,
    startsAt?: string,
    endsAt?: string,
    story?: string,
  ): Promise<EventInfo> =>
    api.post<EventInfo>("/admin/events", {
      name,
      starts_at: startsAt && startsAt.trim() ? startsAt : undefined,
      ends_at: endsAt && endsAt.trim() ? endsAt : undefined,
      story: story && story.trim() ? story : undefined,
    }),

  activateEvent: (eventId: string): Promise<EventInfo> =>
    api.post<EventInfo>(`/admin/events/${eventId}/activate`),

  endEvent: (eventId: string): Promise<EventInfo> =>
    api.post<EventInfo>(`/admin/events/${eventId}/end`),

  restartEvent: (eventId: string): Promise<EventInfo> =>
    api.post<EventInfo>(`/admin/events/${eventId}/restart`),

  updateEvent: (
    eventId: string,
    name: string,
    startsAt?: string,
    endsAt?: string,
    story?: string,
  ): Promise<EventInfo> =>
    api.put<EventInfo>(`/admin/events/${eventId}`, {
      name,
      starts_at: startsAt && startsAt.trim() ? startsAt : undefined,
      ends_at: endsAt && endsAt.trim() ? endsAt : undefined,
      story: story && story.trim() ? story : undefined,
    }),
};
