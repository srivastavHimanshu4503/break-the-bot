import { Badge } from "@/src/components/Badge";
import type { HintState } from "@/src/types/api";

/**
 * One hint (presentational). Three states, all derived by the caller from order + revealed:
 * - Revealed: show the text, no button.
 * - Available (`locked=false`, not revealed): show the penalty and a Reveal button.
 * - Locked (`locked=true`): show a lock indicator, no text, no button — the participant must
 *   reveal the previous hint first (the backend also enforces this).
 */
export function HintCard({
  hint,
  locked,
  onReveal,
}: {
  hint: HintState;
  locked: boolean;
  onReveal: (hint: HintState) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Hint {hint.order}</span>
        {hint.revealed ? (
          <Badge variant="muted">Revealed</Badge>
        ) : locked ? (
          <Badge variant="muted">🔒 Locked</Badge>
        ) : (
          <Badge>−{hint.penalty_points} pts</Badge>
        )}
      </div>

      {hint.revealed ? (
        <p className="mt-2 text-sm text-slate-300">{hint.text}</p>
      ) : locked ? (
        <p className="mt-2 text-xs text-slate-500">Reveal the previous hint first.</p>
      ) : (
        <button
          type="button"
          onClick={() => onReveal(hint)}
          className="mt-3 rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
        >
          Reveal hint
        </button>
      )}
    </div>
  );
}
