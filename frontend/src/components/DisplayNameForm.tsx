"use client";

import { useState } from "react";

/**
 * Edit-display-name form (presentational + local input). Emits the trimmed value via `onSubmit`;
 * the page runs the mutation and shows the success toast. Disabled while saving.
 */
export function DisplayNameForm({
  initialValue,
  onSubmit,
  isSaving,
  errorMessage,
}: {
  initialValue: string;
  onSubmit: (displayName: string) => void;
  isSaving: boolean;
  errorMessage?: string | null;
}) {
  const [value, setValue] = useState(initialValue);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || isSaving) return;
    onSubmit(trimmed);
  }

  const unchanged = value.trim() === initialValue;

  return (
    <form onSubmit={submit} className="rounded-xl border border-slate-800 bg-slate-900 p-6">
      <label htmlFor="display_name" className="text-sm font-medium">
        Display name
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="display_name"
          name="display_name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={isSaving}
          maxLength={100}
          className="flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSaving || unchanged || value.trim().length === 0}
          className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
        >
          {isSaving ? "Saving…" : "Save"}
        </button>
      </div>
      {errorMessage ? (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {errorMessage}
        </p>
      ) : null}
    </form>
  );
}
