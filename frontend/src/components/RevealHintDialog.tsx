"use client";

import type { HintState } from "@/src/types/api";

/**
 * Confirmation dialog shown before a hint is revealed (presentational + accessible). It never
 * calls the API itself — it emits `onConfirm`, and the page runs the mutation. It stays open on
 * error so the inline message is visible and the user can retry or cancel.
 */
export function RevealHintDialog({
  hint,
  isRevealing,
  errorMessage,
  onConfirm,
  onCancel,
}: {
  hint: HintState;
  isRevealing: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-hint-title"
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <h2 id="reveal-hint-title" className="text-lg font-semibold">
          Reveal this hint?
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          This applies a penalty of {hint.penalty_points} points if you solve this tier.
        </p>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-sm text-red-400">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isRevealing}
            className="rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isRevealing}
            className="rounded-md bg-sky-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
          >
            {isRevealing ? "Revealing…" : "Reveal Hint"}
          </button>
        </div>
      </div>
    </div>
  );
}
