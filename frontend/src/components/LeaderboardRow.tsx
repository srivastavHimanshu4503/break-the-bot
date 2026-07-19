import { memo } from "react";

import { Badge } from "@/src/components/ui/Badge";
import { TR, TD } from "@/src/components/ui/Table";
import type { LeaderboardEntry } from "@/src/types/api";

/**
 * One leaderboard row (presentational). Highlights the current participant via `entry.is_me`.
 * Memoized so 15s polling only re-renders rows whose data actually changed.
 */
export const LeaderboardRow = memo(function LeaderboardRow({ entry }: { entry: LeaderboardEntry }) {
  return (
    <TR className={entry.is_me ? "bg-primary/10" : undefined}>
      <TD className="tabular-nums text-muted-foreground">{entry.rank}</TD>
      <TD>
        <span className={entry.is_me ? "font-semibold text-primary" : undefined}>
          {entry.display_name}
        </span>
        {entry.is_me ? (
          <span className="ml-2 align-middle">
            <Badge variant="neutral">You</Badge>
          </span>
        ) : null}
      </TD>
      <TD className="text-right font-medium tabular-nums">{entry.total_score}</TD>
    </TR>
  );
});
