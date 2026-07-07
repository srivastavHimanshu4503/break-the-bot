"use client";

import { useState } from "react";

/**
 * Inline add-hint form (presentational, holds only its inputs). Emits text + penalty; the page
 * computes the hint `order` and runs the mutation. Hint text is required; penalty is a
 * non-negative integer.
 */
export function AddHintForm({
  onSubmit,
  isSubmitting,
}: {
  onSubmit: (text: string, penaltyPoints: number) => void;
  isSubmitting: boolean;
}) {
  const [text, setText] = useState("");
  const [penalty, setPenalty] = useState("0");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const penaltyPoints = Number(penalty);
    if (!text.trim() || isSubmitting || Number.isNaN(penaltyPoints) || penaltyPoints < 0) return;
    onSubmit(text.trim(), penaltyPoints);
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
      <div className="space-y-1">
        <label className="text-xs text-slate-400">Hint text</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          rows={2}
          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
        />
      </div>
      <div className="flex items-end gap-2">
        <div className="space-y-1">
          <label className="text-xs text-slate-400">Penalty points</label>
          <input
            type="number"
            min={0}
            value={penalty}
            onChange={(e) => setPenalty(e.target.value)}
            className="w-32 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting || text.trim().length === 0}
          className="rounded-md bg-sky-600 px-3 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
        >
          {isSubmitting ? "Adding…" : "Add hint"}
        </button>
      </div>
    </form>
  );
}
