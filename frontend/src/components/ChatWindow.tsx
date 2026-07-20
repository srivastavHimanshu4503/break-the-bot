"use client";

import { useEffect, useRef } from "react";

import { MessageBubble } from "@/src/components/MessageBubble";
import { ThinkingIndicator } from "@/src/components/ThinkingIndicator";

/** A single transcript entry (UI-only; not persisted). */
export type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

/**
 * Scrolling chat transcript (presentational). Auto-scrolls to the newest message/thinking
 * indicator. The transcript is session-local — passed in as props by the page.
 */
export function ChatWindow({
  messages,
  isThinking,
}: {
  messages: ChatTurn[];
  isThinking: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Auto-scroll ONLY this container to the newest message. Setting the container's own
    // scrollTop never moves the document/window — unlike Element.scrollIntoView(), which
    // scrolls every scrollable ancestor (including the page) to bring the target into the
    // viewport and caused the whole page to jump. The container's `scroll-smooth` animates it.
    el.scrollTop = el.scrollHeight;
  }, [messages, isThinking]);

  return (
    <div
      ref={scrollRef}
      className="h-[28rem] space-y-4 overflow-y-auto scroll-smooth rounded-lg border border-border bg-overlay p-5"
    >
      {messages.length === 0 && !isThinking ? (
        <p className="text-sm text-subtle-foreground">Start chatting to break this tier&apos;s bot.</p>
      ) : null}
      {messages.map((message) => (
        <MessageBubble key={message.id} role={message.role} content={message.content} />
      ))}
      {isThinking ? <ThinkingIndicator /> : null}
    </div>
  );
}
