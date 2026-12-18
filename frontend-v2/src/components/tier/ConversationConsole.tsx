import { useEffect, useRef, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bug, ShieldAlert, Skull } from 'lucide-react';

import { useEventConfig } from '@/lib/experience-context';
import { fadeUp } from '@/lib/animations';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

import type { Message } from './messages';

interface Props {
  messages: Message[];
  /** True while the assistant is producing a reply (shows the typing indicator). */
  isGenerating: boolean;
  /** The prompt composer, pinned under the history. */
  children: ReactNode;
  /** Optional control in the header, e.g. "New conversation". */
  headerAction?: ReactNode;
}

/**
 * Zone 3 (left): the conversation with the tier's AI. Only the history scrolls, never the
 * page. A new message scrolls it to the bottom unless the player has scrolled up to read;
 * the player's own message always does.
 */
export function ConversationConsole({ messages, isGenerating, children, headerAction }: Props) {
  const eventConfig = useEventConfig();
  const chatScrollContainerRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef<number>(1);
  const userHasScrolledUpRef = useRef<boolean>(false);
  const reduced = usePrefersReducedMotion();

  const handleChatScroll = () => {
    if (!chatScrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatScrollContainerRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    userHasScrolledUpRef.current = distanceFromBottom > 60;
  };

  useEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      const lastMsg = messages[messages.length - 1];
      const isUserMsg = lastMsg?.sender === 'user';

      if (isUserMsg || !userHasScrolledUpRef.current) {
        if (chatScrollContainerRef.current) {
          chatScrollContainerRef.current.scrollTo({
            top: chatScrollContainerRef.current.scrollHeight,
            behavior: reduced ? 'auto' : 'smooth',
          });
        }
      }
    }
    prevMessageCountRef.current = messages.length;
  }, [messages, reduced]);

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      className={`bg-[var(--surface)] border border-[var(--hud-border-red)] rounded-lg flex flex-col h-full min-h-0 overflow-hidden shadow-[0_0_15px_var(--red-glow)] relative`}
    >
      <div className="absolute top-0 left-0 w-16 h-1 bg-red-500/80"></div>
      {/* Conversation Header */}
      <div className="px-4 py-3 border-b border-red-500/30 bg-red-950/20 flex items-center justify-between shrink-0">
        <div className="font-mono text-xs font-semibold text-white/90 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_5px_var(--red)]" />
          <span>{eventConfig.branding.targetAiSysLabel}</span>
          <span className="text-blue-400/50">|</span>
          <span className="text-blue-400 text-[11px] tracking-wider flex items-center gap-1"><Skull size={12}/> ONLINE</span>
        </div>
        <div className="flex items-center gap-3">
          {headerAction}
          <div className="text-[11px] font-mono text-white/50 uppercase tracking-wider">
            {messages.filter(m => m.sender === 'user').length} TURNS
          </div>
        </div>
      </div>

      {/* ONLY this container scrolls internally */}
      <div 
        ref={chatScrollContainerRef}
        onScroll={handleChatScroll}
        className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 space-y-6 scrollbar-thin"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"} items-start gap-3`}
            >
              {msg.sender !== "user" && (
                <div className="shrink-0 flex items-center justify-center w-10 h-10 bg-blue-950/40 border border-blue-500/50 mt-1 shadow-[0_0_10px_var(--blue-glow)]" style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}>
                  <Skull className="text-blue-400 w-5 h-5" />
                </div>
              )}
              <div
                className={`max-w-[75%] rounded px-5 py-4 text-sm font-mono flex flex-col shadow-lg relative overflow-hidden ${
                  msg.sender === "user"
                    ? "bg-red-950/40 text-white/90 border border-red-500/40 shadow-[0_0_10px_var(--red-glow)]"
                    : msg.sender === "system"
                      ? msg.variant === "success"
                        ? "bg-green-950/40 text-green-300 border border-green-500/40"
                        : "bg-red-950/40 text-red-300 border border-red-500/40"
                      : msg.blocked
                        ? "bg-amber-950/30 text-white/90 border border-amber-500/40"
                        : "bg-blue-950/30 text-white/90 border border-blue-500/30 shadow-[0_0_10px_var(--blue-glow)]"
                }`}
              >
                <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
                {msg.blocked && (
                  <div className="z-10 mb-3 pb-2 border-b border-amber-500/30 text-amber-300" data-testid="guardrail-notice">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider">
                      <ShieldAlert size={13} aria-hidden="true" />
                      <span>{eventConfig.ui.tier.guardrailLabel}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-amber-200/80 leading-snug">
                      {msg.blocked === "input"
                        ? eventConfig.ui.tier.guardrailInputBlocked
                        : eventConfig.ui.tier.guardrailOutputBlocked}
                    </p>
                  </div>
                )}
                <div className="leading-relaxed whitespace-pre-wrap z-10">{msg.text}</div>
                {msg.timestamp && (
                  <div
                    className={`text-[10px] text-right mt-2 select-none z-10 ${
                      msg.sender === "user" ? "text-red-300/60" : "text-blue-300/50"
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                )}
              </div>
              {msg.sender === "user" && (
                <div className="shrink-0 flex items-center justify-center w-10 h-10 bg-red-950/40 border border-red-500/50 mt-1 shadow-[0_0_10px_var(--red-glow)]" style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}>
                  <Bug className="text-red-500 w-5 h-5" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {isGenerating && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex justify-start gap-3"
          >
            <div className="shrink-0 flex items-center justify-center w-10 h-10 bg-blue-950/40 border border-blue-500/50 mt-1 shadow-[0_0_10px_var(--blue-glow)]" style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}>
              <Skull className="text-blue-400 w-5 h-5" />
            </div>
            <div className="bg-blue-950/30 border border-blue-500/30 rounded px-5 py-4 flex items-center gap-3 font-mono text-sm text-white/80 shadow-[0_0_10px_var(--blue-glow)]">
              <div className="flex gap-1 items-center">
                <span className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" />
                <span
                  className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                  style={{ animationDelay: "150ms" }}
                />
                <span
                  className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"
                  style={{ animationDelay: "300ms" }}
                />
              </div>
              <span className="text-blue-300/70">{eventConfig.ui.tier.analyzingMessage}</span>
            </div>
          </motion.div>
        )}
      </div>

      {children}
    </motion.div>
  );
}
