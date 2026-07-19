"use client";

/**
 * Admin overview (shell landing). Shows a live Leaderboard section for the current event,
 * reusing the same ranking and table component as the participant leaderboard (one source of
 * truth). Users/Events management live on their own pages (see AdminNav).
 */

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { LeaderboardTable } from "@/src/components/LeaderboardTable";
import { PageHeader } from "@/src/components/layout";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { SectionHeader } from "@/src/components/SectionHeader";
import { useAdminLeaderboard } from "@/src/hooks/useAdminLeaderboard";

export default function AdminOverviewPage() {
  const leaderboard = useAdminLeaderboard();

  return (
    <>
      <PageHeader
        title="Admin console"
        description="Manage users and events from the navigation above."
      />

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
            <p className="text-sm text-muted-foreground">{leaderboard.data.event.name}</p>
            <LeaderboardTable entries={leaderboard.data.entries} />
          </div>
        )}
      </section>
    </>
  );
}
