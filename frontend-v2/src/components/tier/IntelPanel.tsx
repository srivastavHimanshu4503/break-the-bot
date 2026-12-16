import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, FileText, Loader2, Lock, Skull, Unlock } from 'lucide-react';

import type { HintState } from '@/lib/api';
import { useEventConfig } from '@/lib/experience-context';
import { fadeUp } from '@/lib/animations';

import { hintStatus } from './messages';

interface Props {
  hints: HintState[];
  selectedHintId: string | null;
  onSelect: (hintId: string) => void;
  onReveal: (hintId: string) => void;
  /** Called when the player tries to reveal a hint whose predecessor is still hidden. */
  onLockedReveal: (hint: HintState) => void;
  /** The hint being revealed right now, if any. */
  revealingHintId: string | null;
  isCompleted: boolean;
}

/**
 * Zone 5: hints ("intel"). A chip per hint, and a viewer for the selected one that reveals
 * it in place. Hints unlock in order; a locked hint explains why instead of revealing.
 */
export function IntelPanel({ hints, selectedHintId, onSelect, onReveal, onLockedReveal, revealingHintId, isCompleted }: Props) {
  const eventConfig = useEventConfig();
  const hintLabel = (order: number) => `${eventConfig.terminology.hint.toUpperCase()}-0${order}`;

  const selectedHint = hints.find((h) => h.id === selectedHintId) ?? hints[0] ?? null;
  const selectedHintStatus = selectedHint ? hintStatus(selectedHint) : 'locked';
  const isSelectedRevealed = selectedHintStatus === 'revealed' || selectedHint?.revealed;
  const isSelectedLocked = selectedHintStatus === 'locked';

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      className={`p-4 rounded-lg bg-[var(--surface)] border border-[var(--hud-border)] flex flex-col min-h-0 shrink-0 shadow-[0_0_10px_var(--blue-glow)] relative overflow-hidden flex-1 max-h-full mt-1`}
    >
      <div className="absolute top-0 right-0 w-16 h-1 bg-blue-500/50"></div>
      <div className="flex items-center justify-between shrink-0 mb-4">
        <h3 className="font-mono text-xs font-bold text-white flex items-center gap-2 uppercase tracking-wider">
          <Skull className="text-blue-400" size={14} />
          {eventConfig.ui.tier.intelHintsHeading}
        </h3>
        <span className="text-[10px] font-mono text-white/40">
          {hints.filter((h) => h.revealed).length}/{hints.length} Used
        </span>
      </div>

      {/* Intel Navigator: Horizontal Chip Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none shrink-0">
        {hints.map((hint) => {
          const status = hintStatus(hint);
          const isRevealed = status === 'revealed' || hint.revealed;
          const isLocked = status === 'locked';
          const isSelected = selectedHintId === hint.id;

          return (
            <button
              key={hint.id}
              onClick={() => onSelect(hint.id)}
              className={`px-3 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 shrink-0 ${
                isSelected
                  ? 'bg-red-950/60 text-red-400 border border-red-500/50 shadow-[0_0_10px_var(--red-glow)] font-bold'
                  : 'bg-white/5 text-white/50 border border-white/10 hover:text-white hover:bg-white/10'
              }`}
            >
              {isRevealed ? (
                <CheckCircle2 size={12} className="text-blue-400" />
              ) : isLocked ? (
                <Lock size={12} className="text-white/30" />
              ) : (
                <Unlock size={12} className="text-red-400" />
              )}
              <span>{hintLabel(hint.order)}</span>
            </button>
          );
        })}
      </div>

      {/* Classified Intel Viewer: Compact in-place reveal with zero page scroll or layout jump */}
      <div className="min-h-[150px] max-h-[190px] rounded bg-black/40 border border-white/10 p-4 flex flex-col justify-between overflow-y-auto scrollbar-thin mt-2">
        {selectedHint ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedHint.id + (isSelectedRevealed ? '-revealed' : '-locked')}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="flex-1 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] font-mono pb-2 border-b border-red-500/20">
                  <div className="flex items-center gap-1.5">
                    <FileText size={12} className="text-red-400" />
                    <span className="text-white/80 font-bold uppercase">
                      CLASSIFIED :: {hintLabel(selectedHint.order)}
                    </span>
                  </div>
                  <span
                    className={`text-[9px] uppercase font-mono px-2 py-0.5 rounded ${
                      isSelectedRevealed
                        ? 'bg-blue-950/40 text-blue-400 border border-blue-500/40'
                        : isSelectedLocked
                          ? 'bg-white/5 text-white/40 border border-white/10'
                          : 'bg-red-950/40 text-red-400 border border-red-500/40'
                    }`}
                  >
                    {isSelectedRevealed
                      ? eventConfig.ui.tier.hintRevealedBadge
                      : isSelectedLocked
                        ? eventConfig.ui.tier.hintLockedBadge
                        : eventConfig.ui.tier.hintAvailableBadge}
                  </span>
                </div>

                {isSelectedRevealed ? (
                  <div className="space-y-1.5 pt-0.5">
                    <div className="text-xs text-white/90 font-mono leading-relaxed overflow-y-auto">
                      {selectedHint.text}
                    </div>
                  </div>
                ) : isSelectedLocked ? (
                  <div className="space-y-1.5 pt-2 text-center text-white/50 font-mono text-xs">
                    <Lock size={18} className="mx-auto text-white/30 mb-1" />
                    <div className="text-[11px]">{eventConfig.ui.tier.hintSequentialLockedNotice}</div>
                  </div>
                ) : (
                  <div className="space-y-2 pt-1 font-mono">
                    <div className="space-y-1.5 select-none">
                      <div className="h-2 w-full bg-white/10 rounded" />
                      <div className="h-2 w-4/5 bg-white/10 rounded" />
                      <div className="h-2 w-3/4 bg-white/10 rounded" />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-red-500/20 flex items-center justify-between text-xs font-mono mt-3 shrink-0">
                {isSelectedRevealed ? (
                  <span className="text-[10px] text-red-400/80">
                    {eventConfig.ui.tier.hintPenaltyAppliedNotice(selectedHint.penalty_points)}
                  </span>
                ) : (
                  <>
                    <span className="text-[10px] text-red-400/80">
                      {eventConfig.ui.tier.hintPenaltyNotice(selectedHint.penalty_points)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (isSelectedLocked) {
                          onLockedReveal(selectedHint);
                        } else {
                          onReveal(selectedHint.id);
                        }
                      }}
                      disabled={isCompleted || (!isSelectedLocked && revealingHintId !== null)}
                      className={`text-xs font-bold px-3 py-1.5 rounded transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1.5 ${
                        isSelectedLocked
                          ? 'text-white/40 hover:text-white/70 border border-white/10 bg-white/5 hover:bg-white/10'
                          : 'text-red-400 border border-red-500/40 bg-red-950/40 hover:bg-red-900/50 hover:shadow-[0_0_10px_var(--red-glow)]'
                      }`}
                    >
                      {revealingHintId === selectedHint.id ? (
                        <>
                          <Loader2 size={12} className="animate-spin" />
                          <span>{eventConfig.ui.tier.revealingHintButton}</span>
                        </>
                      ) : (
                        <span>{eventConfig.ui.tier.revealHintButton(selectedHint.penalty_points)}</span>
                      )}
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center text-xs font-mono text-white/40 space-y-1">
            <FileText size={16} className="text-white/20" />
            <div>{eventConfig.ui.tier.noHintsMessage}</div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
