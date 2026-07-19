import { LeaderboardRow } from "@/src/components/LeaderboardRow";
import { Table, THead, TBody, TR, TH } from "@/src/components/ui/Table";
import type { LeaderboardEntry } from "@/src/types/api";

/** Ranked leaderboard table (presentational). Uses the shared Table primitives. */
export function LeaderboardTable({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <Table>
      <THead>
        <TR>
          <TH>Rank</TH>
          <TH>Participant</TH>
          <TH className="text-right">Score</TH>
        </TR>
      </THead>
      <TBody>
        {entries.map((entry) => (
          <LeaderboardRow key={entry.user_id} entry={entry} />
        ))}
      </TBody>
    </Table>
  );
}
