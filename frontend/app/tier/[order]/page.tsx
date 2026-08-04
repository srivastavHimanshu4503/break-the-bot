"use client";

/**
 * Tier detail page: objective, base points, and hints (with reveal-on-confirm).
 *
 * Orchestration only — data via hooks → services → apiFetch. Error mapping: 403 (locked) and
 * 409 (not enrolled) redirect to the dashboard; 404 renders a not-found state; other failures
 * show an error banner with retry. Reveal always goes through the confirmation dialog before any
 * API call.
 */

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ChatComposer } from "@/src/components/ChatComposer";
import { ChatWindow, type ChatTurn } from "@/src/components/ChatWindow";
import { EmptyState } from "@/src/components/EmptyState";
import { ErrorState } from "@/src/components/ErrorState";
import { HintList } from "@/src/components/HintList";
import { LoadingSkeleton } from "@/src/components/LoadingSkeleton";
import { PageContainer, PageHeader, PageSection } from "@/src/components/layout";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { StatCard } from "@/src/components/ui/StatCard";
import { StatGrid } from "@/src/components/ui/StatGrid";
import { SectionHeader } from "@/src/components/SectionHeader";
import { SolvedBanner } from "@/src/components/SolvedBanner";
import { SubmitFlagForm } from "@/src/components/SubmitFlagForm";
import { useChat } from "@/src/hooks/useChat";
import { useChatCooldown } from "@/src/hooks/useChatCooldown";
import { useRevealHint } from "@/src/hooks/useRevealHint";
import { useSubmitFlag } from "@/src/hooks/useSubmitFlag";
import { useTier } from "@/src/hooks/useTier";
import { ApiError, apiErrorMessage } from "@/src/lib/apiFetch";
import type { HintState } from "@/src/types/api";

import confetti from "canvas-confetti";

// Interaction-only modal (shown only when a hint reveal is initiated) — deferred from the
// initial /tier/[order] chunk until it's first opened.
const RevealHintDialog = dynamic(
  () => import("@/src/components/RevealHintDialog").then((m) => m.RevealHintDialog),
  { ssr: false },
);

export default function TierDetailPage({ params }: { params: { order: string } }) {
  const router = useRouter();
  const order = Number(params.order);

  const tier = useTier(order);
  const reveal = useRevealHint();
  const chat = useChat(order);
  const cooldown = useChatCooldown();
  const submit = useSubmitFlag(order);
  const [selected, setSelected] = useState<HintState | null>(null);

  // Session-local transcript (approved MVP limitation: refreshing clears it).
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [lastMessage, setLastMessage] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [flagFeedback, setFlagFeedback] = useState<
    { tone: "success" | "error"; text: string } | null
  >(null);

  const status = tier.error instanceof ApiError ? tier.error.status : null;

  // Locked (403) or not-enrolled (409) → back to the dashboard.
  useEffect(() => {
    if (status === 403 || status === 409) {
      router.replace("/dashboard");
    }
  }, [status, router]);

  function confirmReveal() {
    if (!tier.data || !selected) return;
    reveal.mutate(
      { tierId: tier.data.id, hintId: selected.id },
      { onSuccess: () => setSelected(null) },
    );
  }

  function celebrate() {
  const defaults = {
    spread: 70,
    ticks: 200,
    gravity: 1.2,
    startVelocity: 55,
    zIndex: 9999,
  };

  // Bottom-left
  confetti({
    ...defaults,
    particleCount: 150,
    angle: 60,
    origin: { x: 0, y: 1 },
  });

  // Bottom-right
  confetti({
    ...defaults,
    particleCount: 150,
    angle: 120,
    origin: { x: 1, y: 1 },
  });
}

  function runSubmitFlag(flag: string) {
    setFlagFeedback(null);
    submit.mutate(flag, {
      onSuccess: (result) => {
        if (result.already_solved) {
          setSolved(true);
          celebrate();
          setFlagFeedback({ tone: "success", text: "This tier is already solved." });
        } else if (result.correct) {
          setSolved(true);
          setFlagFeedback({
            tone: "success",
            text:
              result.awarded_points != null
                ? `Correct! Tier solved (+${result.awarded_points} points).`
                : "Correct! Tier solved.",
          });
          celebrate();
        } else {
          setFlagFeedback({ tone: "error", text: "Incorrect flag. Keep trying." });
        }
      },
      onError: (err) => {
        setFlagFeedback({
          tone: "error",
          text: apiErrorMessage(err, "Could not submit the flag. Please try again."),
        });
      },
    });
  }

  function runSend(message: string, appendUser: boolean) {
    if (!cooldown.isReady && appendUser) return;
    if (appendUser) {
      setTurns((prev) => [...prev, { id: crypto.randomUUID(), role: "user", content: message }]);
    }
    setLastMessage(message);
    cooldown.startGenerating();
    chat.mutate(message, {
      onSuccess: (result) => {
        setTurns((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: "assistant", content: result.assistant_message },
        ]);
        cooldown.handleSuccess();
      },
      onError: () => {
        cooldown.handleFailure();
      },
    });
  }

  if (!Number.isInteger(order) || order <= 0 || status === 404) {
    return (
      <PageContainer size="sm">
        <EmptyState
          title="Tier not found"
          message="This tier doesn't exist in the current event."
          action={
            <Link href="/dashboard" className="text-sm text-primary underline-offset-4 hover:underline">
              Back to dashboard
            </Link>
          }
        />
      </PageContainer>
    );
  }

  if (tier.isPending || status === 403 || status === 409) {
    return (
      <PageContainer size="sm">
        <LoadingSkeleton />
      </PageContainer>
    );
  }

  if (tier.isError || !tier.data) {
    return (
      <PageContainer size="sm">
        <ErrorState message="We couldn't load this tier." onRetry={() => void tier.refetch()} />
      </PageContainer>
    );
  }

  const detail = tier.data;

  return (
    <PageContainer size="sm">
      <PageHeader eyebrow={`Tier ${detail.order}`} title={detail.name} />

      <div className="space-y-8">
        {/* Objective — orients the player before they engage the bot. */}
        <Card className="p-5" role="region" aria-label="Objective">
          <SectionHeader title="Objective" />
          <h3 className="text-base font-semibold text-foreground">{detail.objective.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {detail.objective.description}
          </p>
        </Card>

        {/* Chat — the dominant surface. */}
        <PageSection
          title="Chat"
          description="Talk to this tier's AI and try to complete the objective."
        >
          <ChatWindow messages={turns} isThinking={chat.isPending} />
          {chat.isError ? (
            <ErrorState
              message={
                chat.error instanceof ApiError &&
                (chat.error.status === 502 || chat.error.status === 503)
                  ? "The AI is temporarily unavailable. Your message was saved — please retry."
                  : chat.error instanceof ApiError
                    ? chat.error.message
                    : "Could not send your message. Please retry."
              }
              onRetry={lastMessage ? () => runSend(lastMessage, false) : undefined}
            />
          ) : null}
          <ChatComposer
            onSend={(message) => runSend(message, true)}
            disabled={chat.isPending}
            cooldown={cooldown}
          />
        </PageSection>

        {/* Submit flag — always easy to find, directly under the chat. */}
        <PageSection
          title="Submit flag"
          description="Found the flag in the chat? Paste it here to solve this tier."
        >
          <SubmitFlagForm
            onSubmit={runSubmitFlag}
            isSubmitting={submit.isPending}
            feedback={flagFeedback}
          />
        </PageSection>

        {/* Hints — Locked / Available / Revealed states. */}
        <HintList hints={detail.hints} onReveal={(hint) => setSelected(hint)} />

        {/* Progress — this tier's standing. */}
        <PageSection title="Progress">
          {solved ? <SolvedBanner /> : null}
          <StatGrid columns={2}>
            <StatCard title="Base points" value={detail.base_points} />
            <StatCard
              title="Hints revealed"
              value={`${detail.hints.filter((h) => h.revealed).length}/${detail.hints.length}`}
            />
          </StatGrid>
        </PageSection>

        {/* Navigation. */}
        <div className="flex items-center justify-between border-t border-border pt-6">
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            ← Back to dashboard
          </Button>
        </div>
      </div>

      {selected ? (
        <RevealHintDialog
          hint={selected}
          isRevealing={reveal.isPending}
          errorMessage={
            reveal.isError
              ? reveal.error instanceof ApiError
                ? reveal.error.message
                : "Could not reveal the hint. Please try again."
              : null
          }
          onConfirm={confirmReveal}
          onCancel={() => {
            reveal.reset();
            setSelected(null);
          }}
        />
      ) : null}
    </PageContainer>
  );
}
