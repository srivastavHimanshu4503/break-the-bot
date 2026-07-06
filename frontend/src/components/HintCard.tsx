import { Badge } from "@/src/components/Badge";
import type { HintState } from "@/src/types/api";

/**
 * One hint (presentational). If revealed, shows the text; otherwise shows the penalty and a
 * Reveal button that asks the caller to open the confirmation dialog (no API call here).
 */
export function HintCard({
  hint,
  onReveal,
}: {
  hint: HintState;
  onReveal: (hint: HintState) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Hint {hint.order}</span>
        {hint.revealed ? (
          <Badge variant="muted">Revealed</Badge>
        ) : (
          <Badge>−{hint.penalty_points} pts</Badge>
        )}
      </div>

      {hint.revealed ? (
        <p className="mt-2 text-sm text-slate-300">{hint.text}</p>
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
