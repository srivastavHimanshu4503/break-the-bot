"use client";

/**
 * Admin overview (shell landing). Shows a live Leaderboard section for the current event,
 * reusing the same ranking and table component as the participant leaderboard (one source of
 * truth). Users/Events management live on their own pages (see AdminNav).
 */

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { LeaderboardTable } from "@/src/components/LeaderboardTable";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useAdminLeaderboard } from "@/src/hooks/useAdminLeaderboard";

export default function AdminOverviewPage() {
  const leaderboard = useAdminLeaderboard();

  return (
    <main className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-2xl font-bold">Admin console</h1>
        <p className="text-sm text-slate-400">Manage users and events from the navigation above.</p>
      </section>

      <section>
        <SectionHeader
          title="Leaderboard"
          subtitle="Live ranking for the current event (same as participants see)."
        />
        {leaderboard.isPending ? (
          <LoadingSkeleton />
        ) : leaderboard.isError ? (
          <ErrorState
            message="We couldn't load the leaderboard."
            onRetry={() => void leaderboard.refetch()}
          />
        ) : !leaderboard.data ? (
          <EmptyState
            title="No live event"
            message="Activate an event to see its leaderboard here."
          />
        ) : leaderboard.data.entries.length === 0 ? (
          <EmptyState
            title="No participants yet"
            message="Standings appear once participants join the event."
          />
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-slate-400">{leaderboard.data.event.name}</p>
            <LeaderboardTable entries={leaderboard.data.entries} />
          </div>
        )}
      </section>
    </main>
  );
}
