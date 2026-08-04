"use client";

import { useState } from "react";

import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { UseChatCooldownReturn } from "@/src/hooks/useChatCooldown";

/**
 * Message input + send button (presentational, holds only its own text). Disabled while a
 * request is in flight or during cooldown; emits the trimmed message via `onSend`.
 */
export function ChatComposer({
  onSend,
  disabled,
  cooldown,
}: {
  onSend: (message: string) => void;
  disabled: boolean;
  cooldown?: UseChatCooldownReturn;
}) {
  const [value, setValue] = useState("");

  const isInputDisabled = disabled || (cooldown ? cooldown.isInputDisabled : false);
  const isSendDisabled = disabled || (cooldown ? cooldown.isSendDisabled : false) || value.trim().length === 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || isSendDisabled) return;
    onSend(trimmed);
  }

  const placeholderText = cooldown?.isGenerating
    ? "Nexus AI is analyzing your request..."
    : cooldown?.isCooldown
      ? "Draft your next prompt..."
      : "Type a message…";

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      {cooldown?.statusMessage && (
        <div
          aria-live="polite"
          className="flex items-center gap-2 text-xs font-mono text-subtle-foreground"
        >
          {cooldown.isGenerating ? (
            <>
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500 animate-ping" />
              <span className="text-amber-600 dark:text-amber-400">
                Nexus AI is analyzing your request...
              </span>
            </>
          ) : cooldown.isCooldown ? (
            <>
              <span className="inline-block w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
              <span className="text-cyan-600 dark:text-cyan-400">
                Analyze the response. Next prompt available in {cooldown.secondsLeft}s
              </span>
            </>
          ) : null}
        </div>
      )}
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && isSendDisabled) {
              e.preventDefault();
            }
          }}
          disabled={isInputDisabled}
          placeholder={placeholderText}
          aria-label="Message"
          aria-disabled={isInputDisabled}
          className="flex-1"
        />
        <Button
          type="submit"
          disabled={isSendDisabled}
          aria-disabled={isSendDisabled}
          aria-label={cooldown?.isCooldown ? `Cooldown active, ${cooldown.secondsLeft} seconds remaining` : "Send message"}
        >
          {cooldown?.isGenerating
            ? "Analyzing..."
            : cooldown?.isCooldown
              ? `${cooldown.secondsLeft}s`
              : "Send"}
        </Button>
      </div>
    </form>
  );
}

