"use client";

/**
 * Leaderboard page. Polls every 15s while the page is active (paused when the tab is hidden).
 * Highlights the current participant and shows their "You are #N" standing.
 */

import Link from "next/link";

import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { LeaderboardTable } from "@/src/components/LeaderboardTable";
import { LoadingOverlay } from "@/src/components/LoadingOverlay";
import { PageContainer, PageHeader } from "@/src/components/layout";
import { useLeaderboard } from "@/src/hooks/useLeaderboard";

export default function LeaderboardPage() {
  const leaderboard = useLeaderboard();

  return (
    <PageContainer size="sm">
      <PageHeader
        title="Leaderboard"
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
        <LoadingOverlay label="Loading leaderboard…" />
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
        <div className="space-y-4">
          {leaderboard.data.me ? (
            <p className="text-sm text-muted-foreground">
              You are{" "}
              <span className="font-semibold text-primary">#{leaderboard.data.me.rank}</span> with{" "}
              <span className="font-semibold text-foreground">{leaderboard.data.me.total_score}</span>{" "}
              points.
            </p>
          ) : null}
          <LeaderboardTable entries={leaderboard.data.entries} />
        </div>
      )}
    </PageContainer>
  );
}
