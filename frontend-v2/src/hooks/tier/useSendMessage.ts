import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import { useChatCooldown } from '@/hooks/useChatCooldown';
import { api } from '@/lib/api';
import { useEventConfig } from '@/lib/experience-context';

import type { AddLocalMessage, SyncWithServer } from './useTierMessages';

interface Options {
  order: number;
  isCompleted: boolean;
  addLocal: AddLocalMessage;
  syncWithServer: SyncWithServer;
}

/**
 * Sending a prompt: shows it at once, calls the tier's AI, shows the reply, starts the
 * cooldown, then refetches so the saved conversation replaces the local copies.
 */
export function useSendMessage({ order, isCompleted, addLocal, syncWithServer }: Options) {
  const eventConfig = useEventConfig();
  const cooldown = useChatCooldown();
  const [input, setInput] = useState('');
  const pendingPromptIdRef = useRef<string | null>(null);

  const chatMutation = useMutation({
    mutationFn: (message: string) => api.chat(order, message),
    onSuccess: (response) => {
      const replyId = addLocal({
        sender: 'ai',
        text: response.assistant_message,
        ...(response.blocked ? { blocked: response.blocked } : {}),
      });
      const promptId = pendingPromptIdRef.current;
      pendingPromptIdRef.current = null;
      cooldown.handleSuccess();
      setInput('');
      void syncWithServer(promptId ? [promptId, replyId] : [replyId]);
    },
    onError: (error) => {
      // The backend keeps the prompt even when the model fails; the refetch shows it.
      const promptId = pendingPromptIdRef.current;
      pendingPromptIdRef.current = null;
      addLocal({
        sender: 'system',
        text: error instanceof Error ? error.message : eventConfig.ui.tier.chatRequestFailedError,
        variant: 'error',
      });
      cooldown.handleFailure();
      void syncWithServer(promptId ? [promptId] : []);
    },
  });

  const send = () => {
    if (!input.trim() || !cooldown.isReady || isCompleted) return;
    const message = input.trim();
    pendingPromptIdRef.current = addLocal({ sender: 'user', text: message });
    cooldown.startGenerating();
    chatMutation.mutate(message);
  };

  return { input, setInput, send, cooldown };
}
