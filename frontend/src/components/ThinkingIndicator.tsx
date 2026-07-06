/** Shown while the assistant's reply is in flight (presentational). */
export function ThinkingIndicator() {
  return (
    <div className="flex justify-start" aria-live="polite">
      <div className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-400">
        AI is thinking…
      </div>
    </div>
  );
}
