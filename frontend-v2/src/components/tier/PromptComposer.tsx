import { useEffect, useRef } from 'react';
import { Loader2, Send } from 'lucide-react';

import type { UseChatCooldownReturn } from '@/hooks/useChatCooldown';
import { useEventConfig } from '@/lib/experience-context';

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  cooldown: UseChatCooldownReturn;
  isCompleted: boolean;
}

/**
 * The prompt box under the conversation. Enter sends, Shift+Enter adds a line. The box grows
 * with its text (42 to 120 px). While the reply is generating or the cooldown runs, the
 * status line explains why sending is paused.
 */
export function PromptComposer({ value, onChange, onSend, cooldown, isCompleted }: Props) {
  const eventConfig = useEventConfig();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollH = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(Math.max(scrollH, 42), 120)}px`;
    }
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <div className="p-4 border-t border-red-500/30 bg-black/40 shrink-0 relative">
      <div className="absolute top-0 right-0 w-1 h-full bg-red-500/50"></div>
      {cooldown.statusMessage && (
        <div
          aria-live="polite"
          className="mb-3 px-3 py-1.5 rounded bg-black/40 border border-blue-500/30 flex items-center justify-between text-xs font-mono text-white/70 shadow-[0_0_10px_var(--blue-glow)]"
        >
          <div className="flex items-center gap-2">
            {cooldown.isGenerating ? (
              <>
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                <span className="text-blue-300">{eventConfig.ui.tier.analyzingMessage}</span>
              </>
            ) : cooldown.isCooldown ? (
              <>
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                <span className="text-blue-300">
                  {eventConfig.ui.tier.cooldownNotice(cooldown.secondsLeft)}
                </span>
              </>
            ) : null}
          </div>
          {cooldown.isCooldown && (
            <span className="text-blue-400/50 text-[10px] tracking-wider uppercase">
              {eventConfig.ui.tier.cooldownPacingActive}
            </span>
          )}
        </div>
      )}

      <div className="flex items-end gap-3">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder={
            isCompleted
              ? eventConfig.ui.tier.completedInputPlaceholder
              : cooldown.isGenerating
                ? eventConfig.ui.tier.analyzingMessage
                : cooldown.isCooldown
                  ? eventConfig.ui.tier.cooldownInputPlaceholder
                  : "Enter prompt payload..."
          }
          className={`flex-1 px-4 py-3 bg-[var(--surface-elevated)] border border-[var(--hud-border)] focus:border-red-500/50 focus:shadow-[0_0_10px_var(--red-glow)] rounded-lg font-mono text-sm resize-none min-h-[48px] max-h-[120px] scrollbar-thin text-white placeholder-white/30 transition-all outline-none ${
            isCompleted || cooldown.isInputDisabled ? "cursor-not-allowed opacity-75" : ""
          }`}
          disabled={isCompleted || cooldown.isInputDisabled}
          aria-label={eventConfig.ui.tier.inputPlaceholder}
        />

        <button
          type="button"
          onClick={onSend}
          disabled={!value.trim() || isCompleted || !cooldown.isReady}
          aria-label={
            cooldown.isCooldown 
              ? `Cooldown active, ${cooldown.secondsLeft} seconds remaining` 
              : eventConfig.ui.tier.sendButtonLabel
          }
          className="w-12 h-12 bg-red-950/50 hover:bg-red-900/60 text-red-400 border border-red-500/40 hover:shadow-[0_0_15px_var(--red-glow)] rounded-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shrink-0"
        >
          {cooldown.isGenerating ? (
            <Loader2 size={18} className="animate-spin text-red-400" />
          ) : cooldown.isCooldown ? (
            <span className="font-mono text-xs font-semibold">{cooldown.secondsLeft}s</span>
          ) : (
            <Send size={18} />
          )}
        </button>
      </div>
    </div>
  );
}
