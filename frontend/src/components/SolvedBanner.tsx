/** Success banner shown once a tier is solved (presentational). */
export function SolvedBanner() {
  return (
    <div
      role="status"
      className="rounded-lg border border-emerald-800 bg-emerald-950/50 p-4 text-center"
    >
      <p className="text-sm font-semibold text-emerald-300">
        Tier solved! The next tier is now unlocked.
      </p>
    </div>
  );
}
