import { Badge } from "@/src/components/Badge";
import type { LeaderboardEntry } from "@/src/types/api";

/** One leaderboard row (presentational). Highlights the current participant via `entry.is_me`. */
export function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <tr className={entry.is_me ? "bg-sky-950/40" : undefined}>
      <td className="px-4 py-2 text-sm tabular-nums text-slate-400">{entry.rank}</td>
      <td className="px-4 py-2 text-sm">
        <span className={entry.is_me ? "font-semibold text-sky-300" : ""}>
          {entry.display_name}
        </span>
        {entry.is_me ? (
          <span className="ml-2 align-middle">
            <Badge variant="neutral">You</Badge>
          </span>
        ) : null}
      </td>
      <td className="px-4 py-2 text-right text-sm tabular-nums font-medium">
        {entry.total_score}
      </td>
    </tr>
  );
}
