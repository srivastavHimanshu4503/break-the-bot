"use client";

import { useEffect, useRef } from "react";

/**
 * Destructive confirmation for restarting an event. Restart clears all gameplay progress
 * (completions, chat history, hint reveals) for this event and re-opens it LIVE; it does NOT
 * remove participants. Keyboard-accessible: focus moves to Cancel on open, Escape cancels.
 */
export function RestartEventDialog({
  eventName,
  isRestarting,
  errorMessage,
  onConfirm,
  onCancel,
}: {
  eventName: string;
  isRestarting: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restart-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
        <h2 id="restart-title" className="text-lg font-semibold">
          Restart “{eventName}”?
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          This clears all gameplay progress for this event — tier completions, chat history, and
          revealed hints — and re-opens it as <span className="font-medium text-slate-200">live</span>.
          Tiers, hints, flags, and participants are kept. This cannot be undone.
        </p>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-sm text-red-400">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={isRestarting}
            className="rounded-md border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isRestarting}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-60"
          >
            {isRestarting ? "Restarting…" : "Restart event"}
          </button>
        </div>
      </div>
    </div>
  );
}
