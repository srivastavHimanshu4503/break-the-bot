"use client";

import { useId, useState } from "react";

/**
 * Deterministic flag submission (ADR-0011). Presentational only: holds the input value and
 * emits the trimmed flag; the page runs the mutation and passes back a feedback line
 * (success/error). Intentionally simple — a single input and a submit button, added beneath the
 * chat without changing the existing chat experience.
 */
export function SubmitFlagForm({
  onSubmit,
  isSubmitting,
  feedback,
}: {
  onSubmit: (flag: string) => void;
  isSubmitting: boolean;
  feedback?: { tone: "success" | "error"; text: string } | null;
}) {
  const [value, setValue] = useState("");
  const uid = useId();
  const inputId = `${uid}-flag`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const flag = value.trim();
    if (!flag || isSubmitting) return;
    onSubmit(flag);
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-5">
      <label htmlFor={inputId} className="text-sm text-slate-300">
        Flag
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={inputId}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="BTB{...}"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm outline-none focus:border-slate-500"
        />
        <button
          type="submit"
          disabled={isSubmitting || value.trim().length === 0}
          className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
        >
          {isSubmitting ? "Submitting…" : "Submit"}
        </button>
      </div>
      {feedback ? (
        <p
          role={feedback.tone === "error" ? "alert" : "status"}
          className={`text-sm ${feedback.tone === "success" ? "text-emerald-400" : "text-red-400"}`}
        >
          {feedback.text}
        </p>
      ) : null}
    </form>
  );
}
