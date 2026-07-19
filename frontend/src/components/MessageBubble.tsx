import { memo } from "react";

import { cn } from "@/src/lib/cn";

/**
 * A single chat turn (presentational). Assistant output is rendered as PLAIN TEXT — React
 * escapes it and `whitespace-pre-wrap` preserves line breaks; no markdown/HTML rendering (no
 * XSS surface). Memoized so appending a new message doesn't re-render the whole transcript.
 */
export const MessageBubble = memo(function MessageBubble({
  role,
  content,
}: {
  role: "user" | "assistant";
  content: string;
}) {
  const isUser = role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
          isUser
            ? "bg-primary text-primary-foreground"
            : "border border-border bg-surface-2 text-foreground",
        )}
      >
        {content}
      </div>
    </div>
  );
});
