"use client";

import { useState } from "react";

/**
 * Create-participant form (presentational, holds only its own inputs). Username is required;
 * display name is optional (backend defaults it to the username). Emits values via `onSubmit`;
 * the page runs the mutation, shows the one-time-password dialog, and resets the form.
 */
export function CreateParticipantForm({
  onSubmit,
  isSubmitting,
  errorMessage,
}: {
  onSubmit: (username: string, displayName: string) => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
}) {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!username.trim() || isSubmitting) return;
    onSubmit(username.trim(), displayName);
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-6"
    >
      <div className="space-y-1">
        <label htmlFor="new-username" className="text-sm text-slate-300">
          Username
        </label>
        <input
          id="new-username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          maxLength={50}
          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="new-display-name" className="text-sm text-slate-300">
          Display name <span className="text-slate-500">(optional)</span>
        </label>
        <input
          id="new-display-name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={100}
          className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-slate-500"
        />
      </div>

      {errorMessage ? (
        <p role="alert" className="text-sm text-red-400">
          {errorMessage}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting || username.trim().length === 0}
        className="rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-60"
      >
        {isSubmitting ? "Creating…" : "Create participant"}
      </button>
    </form>
  );
}
