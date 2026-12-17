/**
 * The tier workspace (`/tier/:id`, GX-008): header, status strip, the conversation with the
 * tier's AI, flag submission and hints. This file only composes the pieces; each zone lives in
 * `components/tier/` and the data and actions in `hooks/tier/` (GE-005 Phase 5.4).
 */

import { useEffect, useState } from 'react';
import { useParams } from 'wouter';

import { RotateCcw } from 'lucide-react';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ConversationConsole } from '@/components/tier/ConversationConsole';
import { FlagPanel } from '@/components/tier/FlagPanel';
import { IntelPanel } from '@/components/tier/IntelPanel';
import { MissionHeader } from '@/components/tier/MissionHeader';
import { MissionStatusStrip } from '@/components/tier/MissionStatusStrip';
import { PromptComposer } from '@/components/tier/PromptComposer';
import { defaultHintId } from '@/components/tier/messages';
import { usePageScrollLock } from '@/hooks/tier/usePageScrollLock';
import { useResetConversation } from '@/hooks/tier/useResetConversation';
import { useRevealHint } from '@/hooks/tier/useRevealHint';
import { useSendMessage } from '@/hooks/tier/useSendMessage';
import { useSubmitFlag } from '@/hooks/tier/useSubmitFlag';
import { useTierData } from '@/hooks/tier/useTierData';
import { useTierMessages } from '@/hooks/tier/useTierMessages';
import { useEventConfig } from '@/lib/experience-context';

/**
 * Route entry for `/tier/:id`. Keying the workspace by tier order gives each tier a fresh
 * component, so per-tier state (typed flag, validation status, local notices, expanded
 * description) resets on navigation without an effect.
 */
export function TierPage() {
  const params = useParams();
  return <TierWorkspace key={params.id} order={Number(params.id)} />;
}

function TierWorkspace({ order }: { order: number }) {
  const eventConfig = useEventConfig();
  usePageScrollLock();

  const { tierQuery, tier, isCompleted, potentialPoints } = useTierData(order);
  const { messages, addLocal, syncWithServer, clearLocal } = useTierMessages(order, tier);
  const chat = useSendMessage({ order, isCompleted, addLocal, syncWithServer });
  const flag = useSubmitFlag({ order, isCompleted, addLocal, syncWithServer });
  const hints = useRevealHint(order, tier);
  const reset = useResetConversation(order, clearLocal);
  const [chosenHintId, setChosenHintId] = useState<string | null>(null);

  // Tier 9 extraction mechanic: the puzzle hides its clue in localStorage.
  useEffect(() => {
    if (order === 9 && tier) {
      if (localStorage.getItem('venom_memory') === null) {
        localStorage.setItem('venom_memory', 'BTB{LIZARD_WHAT_REMAINS_IS_HUMAN}');
      }
    }
  }, [order, tier]);

  if (!Number.isFinite(order)) {
    return <div className="text-center text-white mt-20">{eventConfig.ui.tier.notFoundMessage}</div>;
  }

  if (tierQuery.isLoading) {
    return (
      <div className="text-center text-white/40 font-mono mt-20">
        {eventConfig.ui.tier.loadingPrefix}{eventConfig.terminology.tier.toUpperCase()}...
      </div>
    );
  }

  if (!tier) {
    return (
      <div className="text-center text-white mt-20">
        {tierQuery.error instanceof Error ? tierQuery.error.message : eventConfig.ui.tier.notFoundMessage}
      </div>
    );
  }

  // The player's pick while it still exists; otherwise the first available hint.
  const selectedHintId =
    chosenHintId && tier.hints.some((h) => h.id === chosenHintId) ? chosenHintId : defaultHintId(tier.hints);

  return (
    <div className="w-full flex flex-col space-y-3 lg:h-[calc(100vh-6.75rem)] overflow-hidden">
      <MissionHeader
        tier={tier}
        potentialPoints={potentialPoints}
        isCompleted={isCompleted}
        penaltyFloater={hints.penaltyFloater}
      />
      <MissionStatusStrip isCompleted={isCompleted} potentialPoints={potentialPoints} />

      <div className="flex flex-col lg:flex-row gap-4 items-start flex-1 min-h-0 overflow-hidden">
        <div className="w-full lg:w-[68%] xl:w-[70%] flex flex-col h-full min-h-0 overflow-hidden">
          <ConversationConsole
            messages={messages}
            isGenerating={chat.cooldown.isGenerating}
            headerAction={
              <button
                type="button"
                onClick={reset.ask}
                disabled={isCompleted || chat.cooldown.isGenerating || reset.isResetting}
                className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-white/60 hover:text-white hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw size={11} aria-hidden="true" /> {eventConfig.ui.tier.newConversationButton}
              </button>
            }
          >
            <PromptComposer
              value={chat.input}
              onChange={chat.setInput}
              onSend={chat.send}
              cooldown={chat.cooldown}
              isCompleted={isCompleted}
            />
          </ConversationConsole>
        </div>

        <div className="w-full lg:w-[32%] xl:w-[30%] flex flex-col gap-4 shrink-0">
          <FlagPanel
            flag={flag.flag}
            onFlagChange={flag.setFlag}
            onSubmit={flag.submit}
            status={flag.status}
            isSubmitting={flag.isSubmitting}
            error={flag.error}
            isCompleted={isCompleted}
          />
          {tier.hints.length > 0 && (
            <IntelPanel
              hints={tier.hints}
              selectedHintId={selectedHintId}
              onSelect={setChosenHintId}
              onReveal={hints.reveal}
              onLockedReveal={hints.explainLocked}
              revealingHintId={hints.revealingHintId}
              isCompleted={isCompleted}
            />
          )}
        </div>
      </div>
      <ConfirmDialog
        isOpen={reset.isConfirming}
        title={eventConfig.ui.tier.newConversationConfirmTitle}
        message={eventConfig.ui.tier.newConversationConfirmMessage}
        confirmLabel={eventConfig.ui.tier.newConversationConfirmButton}
        onConfirm={reset.confirm}
        onCancel={reset.cancel}
      />
    </div>
  );
}
