import { useEventConfig } from '@/lib/experience-context';

import { AnimatedScore } from './AnimatedScore';

/** Zone 2: the target AI, the tier status and the potential points in one line. */
export function MissionStatusStrip({ isCompleted, potentialPoints }: { isCompleted: boolean; potentialPoints: number }) {
  const eventConfig = useEventConfig();

  return (
    <div className="h-8 px-4 rounded-lg bg-[var(--surface-elevated)] border border-[var(--hud-border)] shadow-[0_0_10px_var(--blue-glow)] flex items-center justify-between text-xs font-mono text-white/70 shrink-0">
      <div className="flex items-center gap-2">
        <span className="text-white/40">TARGET:</span>
        <span className="text-white font-semibold flex items-center gap-1.5 uppercase">
          <span className="w-2 h-2 rounded-full bg-blue-400 shadow-[0_0_5px_var(--blue)] animate-pulse" />
          {eventConfig.branding.targetAiSysLabel}
        </span>
      </div>
      <div className="flex items-center gap-2 border-l border-r border-blue-500/30 px-6">
        <span className="text-white/40">STATUS:</span>
        <span className={isCompleted ? "text-purple-400 font-semibold uppercase" : "text-blue-400 font-semibold uppercase"}>
          {isCompleted ? "COMPLETED" : "ACTIVE"}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-white/40">POTENTIAL:</span>
        <span className="text-red-500 font-bold">
          <AnimatedScore value={potentialPoints} /> PTS
        </span>
      </div>
    </div>
  );
}
