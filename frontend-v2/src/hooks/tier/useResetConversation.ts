import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/toast-context';
import { api } from '@/lib/api';

/**
 * Starting a fresh conversation with the tier's AI (ADR-0002 amendment). Asks first; on
 * success drops this session's local messages and refetches the tier, whose conversation is
 * now empty. Hints, score and the cooldown are unaffected.
 */
export function useResetConversation(order: number, clearLocal: () => void) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [isConfirming, setConfirming] = useState(false);

  const mutation = useMutation({
    mutationFn: () => api.resetConversation(order),
    onSuccess: async () => {
      clearLocal();
      await queryClient.invalidateQueries({ queryKey: ['tier', order] });
    },
    onError: (error) => {
      showToast(error instanceof Error ? error.message : 'Could not start a new conversation.', 'error');
    },
  });

  return {
    isConfirming,
    ask: () => setConfirming(true),
    cancel: () => setConfirming(false),
    confirm: () => {
      setConfirming(false);
      mutation.mutate();
    },
    isResetting: mutation.isPending,
  };
}
