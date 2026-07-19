"use client";

/**
 * Leaderboard page. Polls every 15s while the page is active (paused when the tab is hidden).
 * Highlights the current participant and surfaces their standing. Presentation only — polling,
 * data flow, and ranking are unchanged.
 */

import Link from "next/link";
import { Star, Trophy } from "lucide-react";

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { LeaderboardTable } from "@/src/components/LeaderboardTable";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { PageContainer, PageHeader } from "@/src/components/layout";
import { StatCard } from "@/src/components/ui/StatCard";
import { StatGrid } from "@/src/components/ui/StatGrid";
import { useLeaderboard } from "@/src/hooks/useLeaderboard";

export default function LeaderboardPage() {
  const leaderboard = useLeaderboard();

  return (
    <PageContainer size="sm">
      <PageHeader
        title="Leaderboard"
        description={leaderboard.data?.event.name}
        actions={
          <Link
            href="/dashboard"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Dashboard
          </Link>
        }
      />

      {leaderboard.isPending ? (
        <LoadingSkeleton />
      ) : leaderboard.isError ? (
        <ErrorState
          message="We couldn't load the leaderboard."
          onRetry={() => void leaderboard.refetch()}
        />
      ) : !leaderboard.data ? (
        <EmptyState title="No live event" message="There's no competition running right now." />
      ) : leaderboard.data.entries.length === 0 ? (
        <EmptyState title="No participants yet" message="Scores will appear as people play." />
      ) : (
        <div className="space-y-6">
          {leaderboard.data.me ? (
            <StatGrid columns={2}>
              <StatCard
                title="Your rank"
                value={`#${leaderboard.data.me.rank}`}
                icon={<Trophy className="h-4 w-4" />}
              />
              <StatCard
                title="Your points"
                value={leaderboard.data.me.total_score}
                icon={<Star className="h-4 w-4" />}
              />
            </StatGrid>
          ) : null}
          <LeaderboardTable entries={leaderboard.data.entries} />
        </div>
      )}
    </PageContainer>
  );
}
