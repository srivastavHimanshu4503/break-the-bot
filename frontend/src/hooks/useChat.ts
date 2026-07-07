import { useMutation } from "@tanstack/react-query";

import { chatService } from "@/src/services/chatService";

/**
 * Sends a chat message for a tier (mutation only — the transcript lives in component state).
 * Chat is the challenge environment and never completes a tier (ADR-0011): solving happens via
 * deterministic flag submission (useSubmitFlag), which owns the related query invalidation.
 */
export function useChat(order: number) {
  return useMutation({
    mutationFn: (message: string) => chatService.sendMessage(order, message),
  });
}
