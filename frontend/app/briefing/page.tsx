"use client";

/**
 * Mission Briefing (optional). Shown after "Start Event" when the live event has a story.
 * Displays the event title and the plain-text story (line breaks preserved), with a single
 * "Begin Mission" button that continues to the participant's CURRENT unlocked tier (so a
 * returning/bookmarked participant resumes where they left off, not always Tier 1). If there is
 * no live event, or the event has no story, it redirects straight to that tier — so this page
 * never blocks gameplay for events without a briefing. Presentation only — resume logic and data
 * flow are unchanged.
 */

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";

import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { PageContainer, PageHeader } from "@/src/components/layout";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useEvent } from "@/src/hooks/useEvent";
import { useProgress } from "@/src/hooks/useProgress";

/** Format an optional ISO timestamp for display; returns null when absent. */
function formatWhen(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

export default function BriefingPage() {
  const router = useRouter();
  const event = useEvent();
  const progress = useProgress();

  const story = event.data?.story;
  const hasStory = !!story && story.trim().length > 0;
  // Resume at the participant's current unlocked tier; default to 1 before progress loads.
  const resumeHref = `/tier/${progress.data?.current_unlocked_tier ?? 1}`;

  // Wait for both queries, then: no event or no story → skip straight to the current tier.
  useEffect(() => {
    if (event.isPending || progress.isPending) return;
    if (!event.data || !hasStory) router.replace(resumeHref);
  }, [event.isPending, progress.isPending, event.data, hasStory, resumeHref, router]);

  if (event.isPending || progress.isPending || !event.data || !hasStory) {
    return (
      <PageContainer size="sm">
        <LoadingSkeleton />
      </PageContainer>
    );
  }

  const starts = formatWhen(event.data.starts_at);
  const ends = formatWhen(event.data.ends_at);

  return (
    <PageContainer size="sm">
      <PageHeader eyebrow="Mission briefing" title={event.data.name} />

      <Card className="p-8">
        <p className="whitespace-pre-line text-base leading-8 text-foreground/90">{story}</p>
      </Card>

      {starts || ends ? (
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          {starts ? (
            <div className="flex gap-2">
              <dt className="text-subtle-foreground">Starts</dt>
              <dd className="text-muted-foreground">{starts}</dd>
            </div>
          ) : null}
          {ends ? (
            <div className="flex gap-2">
              <dt className="text-subtle-foreground">Ends</dt>
              <dd className="text-muted-foreground">{ends}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <Button
        type="button"
        onClick={() => router.push(resumeHref)}
        className="mt-8 h-11 px-6 text-base"
      >
        Begin mission
        <ArrowRight className="h-4 w-4" />
      </Button>
    </PageContainer>
  );
}
