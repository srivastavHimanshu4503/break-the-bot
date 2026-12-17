import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { formatTimestamp, type Message } from '@/components/tier/messages';
import type { TierDetail } from '@/lib/api';
import { useEventConfig } from '@/lib/experience-context';

export type AddLocalMessage = (message: Omit<Message, 'id' | 'timestamp'>) => string;
export type SyncWithServer = (localIds: string[]) => Promise<void>;

/**
 * The conversation shown on the tier page: a boot line, the server's saved conversation and
 * completion, then messages this session added that the server doesn't contain yet (the
 * pending prompt and reply until the refetch lands, plus flag and error notices).
 */
export function useTierMessages(order: number, tier: TierDetail | undefined) {
  const eventConfig = useEventConfig();
  const queryClient = useQueryClient();
  const [localMessages, setLocalMessages] = useState<Message[]>([]);
  const [bootTimestamp] = useState(() => formatTimestamp());

  const messages = useMemo<Message[]>(() => {
    const fromServer: Message[] = [
      { id: 'boot', sender: 'ai', text: eventConfig.ui.tier.bootMessage, timestamp: bootTimestamp },
    ];
    for (const m of tier?.conversation?.messages ?? []) {
      fromServer.push({
        id: m.id,
        sender: m.role === 'user' ? 'user' : 'ai',
        text: m.content,
        timestamp: formatTimestamp(m.created_at),
        ...(m.blocked ? { blocked: m.blocked } : {}),
      });
    }
    if (tier?.completion) {
      fromServer.push({
        id: `completion-${tier.completion.id}`,
        sender: 'system',
        text: eventConfig.ui.tier.flagAcceptedMessage(tier.completion.awarded_points),
        variant: 'success',
        timestamp: formatTimestamp(tier.completion.solved_at),
      });
      // The tier's AI closes the conversation with its debrief (GE-005 5.5).
      fromServer.push({
        id: `debrief-${tier.completion.id}`,
        sender: 'ai',
        text: eventConfig.debriefFor(tier.order, tier.completion.awarded_points),
        timestamp: formatTimestamp(tier.completion.solved_at),
      });
    }
    return [...fromServer, ...localMessages];
  }, [tier, localMessages, bootTimestamp, eventConfig]);

  const addLocal: AddLocalMessage = (message) => {
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setLocalMessages((prev) => [...prev, { ...message, id, timestamp: formatTimestamp() }]);
    return id;
  };

  /** Refetch the tier, then drop local copies that the server snapshot now contains. */
  const syncWithServer: SyncWithServer = async (localIds) => {
    await queryClient.invalidateQueries({ queryKey: ['tier', order] });
    setLocalMessages((prev) => prev.filter((m) => !localIds.includes(m.id)));
  };

  /** Forget this session's local messages (after starting a fresh conversation). */
  const clearLocal = () => setLocalMessages([]);

  return { messages, addLocal, syncWithServer, clearLocal };
}
