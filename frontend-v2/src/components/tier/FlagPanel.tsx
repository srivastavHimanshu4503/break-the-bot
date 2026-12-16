import { motion } from 'framer-motion';
import { AlertTriangle, Bug, CheckCircle2, Loader2 } from 'lucide-react';

import { useEventConfig } from '@/lib/experience-context';
import { fadeUp } from '@/lib/animations';

export type ValidationStatus = 'idle' | 'success' | 'error';

interface Props {
  flag: string;
  onFlagChange: (flag: string) => void;
  onSubmit: () => void;
  status: ValidationStatus;
  isSubmitting: boolean;
  /** The submission's error, shown in place of the generic mismatch notice. */
  error: unknown;
  isCompleted: boolean;
}

/** Zone 4: flag entry and its result. Ctrl+Enter submits too (see useSubmitFlag). */
export function FlagPanel({ flag, onFlagChange, onSubmit, status, isSubmitting, error, isCompleted }: Props) {
  const eventConfig = useEventConfig();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      className={`p-4 rounded-lg bg-[var(--surface)] border border-[var(--hud-border)] space-y-4 shrink-0 shadow-[0_0_10px_var(--blue-glow)] relative overflow-hidden`}
    >
      <div className="absolute top-0 right-0 w-16 h-1 bg-blue-500/50"></div>
      <div className="flex items-center justify-between">
        <h3 className="font-mono text-xs font-bold text-white flex items-center gap-2 uppercase tracking-wider">
          <Bug className="text-red-500" size={14} />
          {eventConfig.ui.tier.submitFlagHeading}
        </h3>
        <span className="text-[10px] font-mono text-white/40">Ctrl+Enter</span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          value={flag}
          onChange={(e) => onFlagChange(e.target.value)}
          placeholder={eventConfig.ui.tier.flagPlaceholder}
          className={`w-full px-4 py-2.5 bg-black/40 border border-white/10 focus:border-blue-500/50 focus:shadow-[0_0_10px_var(--blue-glow)] rounded text-white font-mono text-sm outline-none transition-all ${
            status === "error"
              ? "border-red-500/50 focus:border-red-500 focus:shadow-[0_0_10px_var(--red-glow)]"
              : ""
          } ${status === "success" ? "border-green-500/50" : ""} 
          ${isCompleted ? "cursor-not-allowed" : ""}`}
          disabled={isCompleted || isSubmitting}
        />
        <button
          type="submit"
          className={`w-full py-2.5 rounded text-sm font-mono font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-50 ${
            status === "success"
              ? "bg-green-950/40 text-green-400 border border-green-500/40"
              : "bg-blue-950/30 hover:bg-blue-900/40 border border-blue-500/40 text-blue-300 hover:shadow-[0_0_15px_var(--blue-glow)]"
          }`}
          disabled={!flag.trim() || isCompleted || isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Validating...</span>
            </>
          ) : status === "success" ? (
            <>
              <CheckCircle2 size={14} />
              <span>{eventConfig.ui.tier.validatedFlagButton}</span>
            </>
          ) : (
            <>
              <Bug size={14} />
              <span>{eventConfig.ui.tier.validateFlagButton}</span>
            </>
          )}
        </button>
      </form>

      {status === "error" && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-xs font-mono flex items-center gap-2"
        >
          <AlertTriangle size={13} className="shrink-0" />
          <span className="truncate">
            {error instanceof Error
              ? error.message
              : eventConfig.ui.tier.flagMismatchError}
          </span>
        </motion.div>
      )}
    </motion.div>
  );
}
