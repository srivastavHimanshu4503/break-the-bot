/**
 * Chat service — typed boundary to POST /tiers/{order}/chat (via the `/api/backend` proxy).
 *
 * Errors are NOT swallowed: the tier page distinguishes 403 (locked), 404 (not found), and
 * 502/503 (AI unavailable) to react correctly, so ApiError propagates to the hook/page.
 */

import { api } from "@/src/lib/apiFetch";
import type { ChatResponse } from "@/src/types/api";

export const chatService = {
  sendMessage: (order: number, message: string): Promise<ChatResponse> =>
    api.post<ChatResponse>(`/tiers/${order}/chat`, { message }),
};
