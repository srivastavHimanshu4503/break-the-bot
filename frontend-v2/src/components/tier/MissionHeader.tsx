import { useState } from 'react';
import { Link } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { Bug, CheckCircle2, ChevronLeft, Skull } from 'lucide-react';

import type { TierDetail } from '@/lib/api';
import { useEventConfig } from '@/lib/experience-context';
import { fadeUp } from '@/lib/animations';

import { AnimatedScore } from './AnimatedScore';

export interface PenaltyFloater {
  id: string;
  penalty: number;
}

interface Props {
  tier: TierDetail;
  potentialPoints: number;
  isCompleted: boolean;
  penaltyFloater: PenaltyFloater | null;
}

/** Zone 1: back link, tier name and objective, potential points and completion badge. */
export function MissionHeader({ tier, potentialPoints, isCompleted, penaltyFloater }: Props) {
  const { terminology } = useEventConfig();
  const [isDescExpanded, setIsDescExpanded] = useState<boolean>(false);
  const descriptionNeedsExpansion = (tier.objective.description || '').length > 140;

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-lg bg-[var(--surface)] border border-[var(--hud-border-red)] shadow-[0_0_15px_var(--red-glow)] backdrop-blur-md shrink-0 relative overflow-hidden"
    >
      <div className="absolute top-0 left-0 w-1 h-full bg-red-500/80"></div>
      <div className="flex items-center gap-4 flex-1 min-w-0 z-10">
        <div className="hidden md:flex shrink-0 items-center justify-center w-16 h-16 bg-red-950/40 border border-red-500/50" style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}>
          <Bug className="text-red-500 w-8 h-8" />
        </div>
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-xs font-mono text-white/60 hover:text-white transition-colors"
            >
              <ChevronLeft size={13} /> Back to {terminology.missionControl}
            </Link>
            <span className="text-white/20">•</span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono tracking-wider bg-red-950/60 text-red-400 border border-red-500/30 uppercase`}
            >
              {terminology.tier.toUpperCase()} {tier.order}
            </span>
            <span className="text-white/20">•</span>
            <span className="font-mono text-xs text-blue-400 font-semibold">
              {tier.base_points} PTS BASE
            </span>
          </div>

          <h1 className="text-xl md:text-2xl font-bold text-white tracking-wide truncate">
            {tier.name}
          </h1>

          <div className="text-xs text-white/70 font-mono flex items-start gap-2 pt-0.5">
            <div className="flex-1 leading-relaxed text-[11px] md:text-xs">
              <span className="text-white/70">
                {descriptionNeedsExpansion && !isDescExpanded
                  ? `${tier.objective.description.slice(0, 140)}...`
                  : tier.objective.description}
              </span>
              {descriptionNeedsExpansion && (
                <button
                  type="button"
                  onClick={() => setIsDescExpanded((v) => !v)}
                  className="ml-2 text-blue-400 hover:underline font-semibold focus:outline-none text-[11px] inline-block"
                >
                  {isDescExpanded ? 'Read Less' : 'Read More'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-6 shrink-0 relative z-10 pl-4 border-l border-white/10">
        <div className="text-right font-mono">
          <div className="text-[10px] text-white/40 uppercase tracking-wider">
            POTENTIAL POINTS:
          </div>
          <div className="text-xl md:text-2xl font-bold text-red-500 tracking-wider">
            <AnimatedScore value={potentialPoints} /> <span className="text-sm font-normal text-white/50">PTS</span>
          </div>
        </div>

        <AnimatePresence>
          {penaltyFloater && (
            <motion.div
              key={penaltyFloater.id}
              initial={{ opacity: 1, y: 0, scale: 1 }}
              animate={{ 
                opacity: [1, 1, 0], 
                y: [0, -8, -16],
                scale: [1, 1, 0.96]
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.4, times: [0, 0.72, 1], ease: "easeOut" }}
              className="pointer-events-none absolute -top-3.5 right-1 text-xs font-mono font-bold text-red-400 bg-red-950/80 px-2 py-0.5 rounded border border-red-500/50 shadow-[0_0_10px_var(--red-glow)] z-30"
            >
              -{penaltyFloater.penalty} pts
            </motion.div>
          )}
        </AnimatePresence>

        {isCompleted ? (
          <div className="flex items-center gap-1.5 text-purple-400 bg-purple-950/40 px-3 py-1.5 rounded-full border border-purple-500/40 text-xs font-mono shadow-[0_0_10px_rgba(168,85,247,0.4)]">
            <CheckCircle2 size={14} />
            <span>COMPLETED</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-blue-400 bg-blue-950/40 px-3 py-1.5 rounded-full border border-blue-500/40 text-xs font-mono shadow-[0_0_10px_var(--blue-glow)]">
            <Skull size={14} />
            <span>ACTIVE</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}
