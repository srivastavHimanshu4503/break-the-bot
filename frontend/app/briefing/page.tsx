"use client";

/**
 * Mission Briefing (optional). Shown after "Start Event" when the live event has a story.
 * Displays the event title and the plain-text story (line breaks preserved), with a single
 * "Begin Mission" button that continues to the participant's CURRENT unlocked tier (so a
 * returning/bookmarked participant resumes where they left off, not always Tier 1). If there is
 * no live event, or the event has no story, it redirects straight to that tier — so this page
 * never blocks gameplay for events without a briefing.
 */

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { PageContainer, PageHeader } from "@/src/components/layout";
import { useEvent } from "@/src/hooks/useEvent";
import { useProgress } from "@/src/hooks/useProgress";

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

  return (
    <PageContainer size="sm">
      <PageHeader eyebrow="Mission Briefing" title={event.data.name} />

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">{story}</p>
      </div>

      <button
        type="button"
        onClick={() => router.push(resumeHref)}
        className="mt-6 rounded-md bg-sky-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-sky-500"
      >
        Begin Mission
      </button>
    </PageContainer>
  );
}
