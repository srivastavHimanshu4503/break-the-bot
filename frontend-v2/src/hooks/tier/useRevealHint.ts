import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { PenaltyFloater } from '@/components/tier/MissionHeader';
import { useToast } from '@/components/toast-context';
import { api, type HintState, type TierDetail } from '@/lib/api';
import { useEventConfig } from '@/lib/experience-context';

/**
 * Revealing hints. A reveal shows the penalty briefly next to the score and refetches the
 * tier and progress. Trying a hint whose predecessor is still hidden explains the order.
 */
export function useRevealHint(order: number, tier: TierDetail | undefined) {
  const eventConfig = useEventConfig();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [penaltyFloater, setPenaltyFloater] = useState<PenaltyFloater | null>(null);

  const revealMutation = useMutation({
    mutationFn: (hintId: string) => {
      if (!tier) throw new Error('Tier not loaded.');
      return api.revealHint(tier.id, hintId);
    },
    onSuccess: (_, hintId) => {
      const revealedHint = tier?.hints.find((h) => h.id === hintId);
      if (revealedHint) {
        setPenaltyFloater({ id: String(Date.now()), penalty: revealedHint.penalty_points });
        setTimeout(() => setPenaltyFloater(null), 1500);
      }
      void queryClient.invalidateQueries({ queryKey: ['tier', order] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
    onError: (error) => {
      showToast(error instanceof Error ? error.message : 'Hint decryption failed.', 'error');
    },
  });

  const explainLocked = (hint: Pick<HintState, 'order'>) => {
    const prior = tier?.hints.find((h) => h.order < hint.order && !h.revealed);
    const priorOrder = prior ? prior.order : hint.order - 1;
    showToast(eventConfig.ui.tier.lockedHintToastNotice(priorOrder, hint.order), 'error');
  };

  return {
    reveal: revealMutation.mutate,
    revealingHintId: revealMutation.isPending ? (revealMutation.variables ?? null) : null,
    penaltyFloater,
    explainLocked,
  };
}
