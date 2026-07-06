import { LeaderboardRow } from "@/src/components/LeaderboardRow";
import type { LeaderboardEntry } from "@/src/types/api";

/** Ranked leaderboard table (presentational). */
export function LeaderboardTable({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="px-4 py-2 font-medium">Rank</th>
            <th className="px-4 py-2 font-medium">Participant</th>
            <th className="px-4 py-2 text-right font-medium">Score</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {entries.map((entry) => (
            <LeaderboardRow key={entry.user_id} entry={entry} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
