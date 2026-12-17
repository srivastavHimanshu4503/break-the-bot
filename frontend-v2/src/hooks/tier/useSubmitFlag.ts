import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { ValidationStatus } from '@/components/tier/FlagPanel';
import { api } from '@/lib/api';
import { celebrate } from '@/lib/celebration';
import { useEventConfig } from '@/lib/experience-context';
import { useToast } from '@/components/toast-context';

import type { AddLocalMessage, SyncWithServer } from './useTierMessages';

interface Options {
  order: number;
  isCompleted: boolean;
  addLocal: AddLocalMessage;
  syncWithServer: SyncWithServer;
}

/**
 * Flag submission. A correct flag celebrates and refreshes progress, the tier list and the
 * leaderboard; a wrong one shows the error for 2.5 s. Ctrl+Enter (Cmd+Enter) submits from
 * anywhere on the page.
 */
export function useSubmitFlag({ order, isCompleted, addLocal, syncWithServer }: Options) {
  const eventConfig = useEventConfig();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [flag, setFlag] = useState('');
  const [status, setStatus] = useState<ValidationStatus>('idle');

  const submitMutation = useMutation({
    mutationFn: () => api.submitFlag(order, flag.trim()),
    onSuccess: (response) => {
      // `correct` is the comparison result even for an already-solved tier, so a wrong guess
      // on a solved tier is shown as invalid, never as a success.
      if (response.correct) {
        celebrate();
        setStatus('success');
        const noticeId = addLocal({
          sender: 'system',
          text: response.already_solved
            ? eventConfig.ui.tier.flagAlreadyAcceptedMessage
            : eventConfig.ui.tier.flagAcceptedMessage(response.awarded_points ?? 0),
          variant: 'success',
        });
        // The refetched tier carries the completion notice; drop the local one then.
        void syncWithServer(response.already_solved ? [] : [noticeId]);
        void queryClient.invalidateQueries({ queryKey: ['progress'] });
        void queryClient.invalidateQueries({ queryKey: ['tiers'] });
        void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
        // Announce each badge this solve earned (ADR-0015).
        for (const code of response.badges_awarded ?? []) {
          const badge = eventConfig.ui.badges[code];
          if (badge) showToast(eventConfig.ui.tier.badgeEarnedToast(badge.name), 'success');
        }
      } else {
        setStatus('error');
        addLocal({ sender: 'system', text: eventConfig.ui.tier.invalidFlagMessage, variant: 'error' });
        setTimeout(() => setStatus('idle'), 2500);
      }
    },
    onError: (error) => {
      setStatus('error');
      addLocal({
        sender: 'system',
        text: error instanceof Error ? error.message : eventConfig.ui.tier.flagSubmissionError,
        variant: 'error',
      });
    },
  });

  const submitFlag = submitMutation.mutate;
  const isSubmitting = submitMutation.isPending;

  const submit = () => {
    if (!flag.trim() || isSubmitting || isCompleted) return;
    submitFlag();
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (flag.trim() && !isCompleted && !isSubmitting) {
          e.preventDefault();
          submitFlag();
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [flag, isCompleted, isSubmitting, submitFlag]);

  return { flag, setFlag, status, submit, isSubmitting, error: submitMutation.error };
}
