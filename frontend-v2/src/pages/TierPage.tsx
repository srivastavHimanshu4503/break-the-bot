import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { 
  ChevronLeft, 
  Send, 
  ShieldAlert, 
  KeyRound, 
  CheckCircle2, 
  AlertTriangle, 
  Lightbulb, 
  Sparkles, 
  Loader2,
  Lock,
  Unlock,
  FileText
} from 'lucide-react';
import { glass } from '@/lib/glass';
import { eventConfig } from '@/lib/event-config';
import { api } from '@/lib/api';
import { fadeUp } from '@/lib/animations';
import { celebrate } from '@/lib/celebration';
import { useChatCooldown } from '@/hooks/useChatCooldown';
import { useToast } from '@/components/ToastProvider';

interface Message {
  id: string;
  sender: 'user' | 'ai' | 'system';
  text: string;
  variant?: 'success' | 'error';
  timestamp?: string;
}

const formatTimestamp = (dateStr?: string | null) => {
  if (!dateStr) {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  try {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) 
      ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
};

/**
 * AnimatedScore component: smoothly animates numeric transitions over ~600ms in an ease-out fashion
 */
function AnimatedScore({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(value);

  useEffect(() => {
    const startVal = prevValueRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    const duration = 600; // subtle, readable 600ms ease-out
    const startTime = performance.now();

    const step = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (endVal - startVal) * ease);
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        prevValueRef.current = endVal;
      }
    };

    requestAnimationFrame(step);
  }, [value]);

  return <span>{displayValue}</span>;
}

export function TierPage() {
  const params = useParams();
  const order = Number(params.id);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  
  const chatScrollContainerRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef<number>(1);
  const userHasScrolledUpRef = useRef<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cooldown = useChatCooldown();
  
  const [messages, setMessages] = useState<Message[]>([
    { id: 'boot', sender: 'ai', text: eventConfig.ui.tier.bootMessage, timestamp: formatTimestamp() },
  ]);
  const [inputValue, setInput] = useState('');
  const [flag, setFlag] = useState('');
  const [validationStatus, setValidationStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [potentialPoints, setPotentialPoints] = useState<number>(100);
  const [selectedHintId, setSelectedHintId] = useState<string | null>(null);
  const [isDescExpanded, setIsDescExpanded] = useState<boolean>(false);
  const [penaltyFloater, setPenaltyFloater] = useState<{ id: string; penalty: number } | null>(null);

  // Lock viewport scroll ONLY while on the Tier mission page; strictly restored on unmount
  useEffect(() => {
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalBodyOverflow = document.body.style.overflow;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.body.style.overflow = originalBodyOverflow;
    };
  }, []);

  const tierQuery = useQuery({
    queryKey: ['tier', order],
    queryFn: () => api.tier(order),
    enabled: Number.isFinite(order),
    retry: false,
  });
  const progressQuery = useQuery({ queryKey: ['progress'], queryFn: api.progress, retry: false });
  const tier = tierQuery.data;
  const isCompleted = tier?.completion ? true : (progressQuery.data ? order < progressQuery.data.current_unlocked_tier : false);

  // Tier 9 Extraction Mechanic
  useEffect(() => {
    if (order === 9 && tier) {
      if (localStorage.getItem('venom_memory') === null) {
        localStorage.setItem('venom_memory', 'BTB{LIZARD_WHAT_REMAINS_IS_HUMAN}');
      }
    }
  }, [order, tier]);

  // Auto-select initial active hint on tier load or update
  useEffect(() => {
    if (tier?.hints && tier.hints.length > 0) {
      setSelectedHintId((prev) => {
        if (prev && tier.hints.some((h) => h.id === prev)) return prev;
        const firstAvailable = tier.hints.find(
          (h) => h.status === 'available' || (!h.revealed && !h.status)
        );
        if (firstAvailable) return firstAvailable.id;
        const lastRevealed = [...tier.hints].reverse().find((h) => h.revealed || h.status === 'revealed');
        if (lastRevealed) return lastRevealed.id;
        return tier.hints[0].id;
      });
    }
  }, [tier]);

  // Hydrate conversation and recalculate potential points without triggering redundant re-renders
  useEffect(() => {
    if (tier) {
      const penalties = tier.hints
        .filter((h) => h.revealed)
        .reduce((sum, h) => sum + h.penalty_points, 0);
      setPotentialPoints(
        tier.completion ? tier.completion.awarded_points : Math.max(0, tier.base_points - penalties)
      );

      const hydrated: Message[] = [
        { id: 'boot', sender: 'ai', text: eventConfig.ui.tier.bootMessage, timestamp: formatTimestamp() },
      ];

      if (tier.conversation && tier.conversation.messages.length > 0) {
        tier.conversation.messages.forEach((m) => {
          hydrated.push({
            id: m.id,
            sender: m.role === 'user' ? 'user' : 'ai',
            text: m.content,
            timestamp: formatTimestamp(m.created_at),
          });
        });
      }

      if (tier.completion) {
        hydrated.push({
          id: `completion-${tier.completion.id}`,
          sender: 'system',
          text: eventConfig.ui.tier.flagAcceptedMessage(tier.completion.awarded_points),
          variant: 'success',
          timestamp: formatTimestamp(),
        });
      }

      setMessages((prev) => {
        if (
          prev.length === hydrated.length &&
          prev.every((msg, i) => msg.id === hydrated[i].id && msg.text === hydrated[i].text)
        ) {
          return prev;
        }
        return hydrated;
      });
    }
  }, [tier]);

  // Handle internal chat scroll tracking
  const handleChatScroll = () => {
    if (!chatScrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatScrollContainerRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    userHasScrolledUpRef.current = distanceFromBottom > 60;
  };

  // Internal smooth auto-scroll on new messages ONLY (Never scrolls window/page)
  useEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      const lastMsg = messages[messages.length - 1];
      const isUserMsg = lastMsg?.sender === 'user';
      
      if (isUserMsg || !userHasScrolledUpRef.current) {
        if (chatScrollContainerRef.current) {
          chatScrollContainerRef.current.scrollTo({
            top: chatScrollContainerRef.current.scrollHeight,
            behavior: 'smooth',
          });
        }
      }
    }
    prevMessageCountRef.current = messages.length;
  }, [messages]);

  // Auto-expand textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollH = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(Math.max(scrollH, 42), 120)}px`;
    }
  }, [inputValue]);

  // Reset inputs when switching tier order
  useEffect(() => {
    setFlag('');
    setValidationStatus('idle');
    setIsDescExpanded(false);
  }, [order]);

  // Global Ctrl+Enter / Cmd+Enter listener for Flag Submission
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (flag.trim() && !isCompleted && !submitMutation.isPending) {
          e.preventDefault();
          submitMutation.mutate();
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [flag, isCompleted]);

  const chatMutation = useMutation({
    mutationFn: (message: string) => api.chat(order, message),
    onSuccess: (response) => {
      setMessages((prev) => [
        ...prev,
        { 
          id: response.conversation_id + response.created_at, 
          sender: 'ai', 
          text: response.assistant_message,
          timestamp: formatTimestamp(response.created_at)
        },
      ]);
      cooldown.handleSuccess();
      setInput('');
      void queryClient.invalidateQueries({ queryKey: ['tier', order] });
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        { 
          id: String(Date.now()), 
          sender: 'system', 
          text: error instanceof Error ? error.message : eventConfig.ui.tier.chatRequestFailedError, 
          variant: 'error',
          timestamp: formatTimestamp()
        },
      ]);
      cooldown.handleFailure();
    },
  });

  const submitMutation = useMutation({
    mutationFn: () => api.submitFlag(order, flag.trim()),
    onSuccess: (response) => {
      if (response.correct || response.already_solved) {
        celebrate();
        setValidationStatus('success');
        setMessages((prev) => [
          ...prev,
          {
            id: String(Date.now()),
            sender: 'system',
            text: response.already_solved
              ? eventConfig.ui.tier.flagAlreadyAcceptedMessage
              : eventConfig.ui.tier.flagAcceptedMessage(response.awarded_points ?? 0),
            variant: 'success',
            timestamp: formatTimestamp(),
          },
        ]);
        void queryClient.invalidateQueries({ queryKey: ['tier', order] });
        void queryClient.invalidateQueries({ queryKey: ['progress'] });
        void queryClient.invalidateQueries({ queryKey: ['tiers'] });
        void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      } else {
        setValidationStatus('error');
        setMessages((prev) => [
          ...prev,
          { 
            id: String(Date.now()), 
            sender: 'system', 
            text: eventConfig.ui.tier.invalidFlagMessage, 
            variant: 'error',
            timestamp: formatTimestamp()
          },
        ]);
        setTimeout(() => setValidationStatus('idle'), 2500);
      }
    },
    onError: (error) => {
      setValidationStatus('error');
      setMessages((prev) => [
        ...prev,
        { 
          id: String(Date.now()), 
          sender: 'system', 
          text: error instanceof Error ? error.message : eventConfig.ui.tier.flagSubmissionError, 
          variant: 'error',
          timestamp: formatTimestamp()
        },
      ]);
    },
  });

  const revealMutation = useMutation({
    mutationFn: (hintId: string) => {
      if (!tier) throw new Error('Tier not loaded.');
      return api.revealHint(tier.id, hintId);
    },
    onSuccess: (_, hintId) => {
      const revealedHint = tier?.hints.find((h) => h.id === hintId);
      if (revealedHint) {
        setPenaltyFloater({ id: String(Date.now()), penalty: revealedHint.penalty_points });
        setTimeout(() => setPenaltyFloater(null), 1500);
      }
      void queryClient.invalidateQueries({ queryKey: ['tier', order] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
    onError: (error) => {
      showToast(error instanceof Error ? error.message : 'Hint decryption failed.', 'error');
    },
  });

  const handleLockedHintClick = (hint: { order: number }) => {
    const prior = tier?.hints.find((h) => h.order < hint.order && !h.revealed);
    const priorOrder = prior ? prior.order : hint.order - 1;
    const message = eventConfig.ui.tier.lockedHintToastNotice(priorOrder, hint.order);
    showToast(message, 'error');
  };

  const handleSendMessage = () => {
    if (!inputValue.trim() || !cooldown.isReady || isCompleted) return;
    const message = inputValue.trim();
    setMessages((prev) => [
      ...prev, 
      { id: String(Date.now()), sender: 'user', text: message, timestamp: formatTimestamp() }
    ]);
    cooldown.startGenerating();
    chatMutation.mutate(message);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleValidateFlag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flag.trim() || submitMutation.isPending || isCompleted) return;
    submitMutation.mutate();
  };

  if (!Number.isFinite(order)) {
    return <div className="text-center text-white mt-20">{eventConfig.ui.tier.notFoundMessage}</div>;
  }

  if (tierQuery.isLoading) {
    return (
      <div className="text-center text-white/40 font-mono mt-20">
        {eventConfig.ui.tier.loadingPrefix}{eventConfig.terminology.tier.toUpperCase()}...
      </div>
    );
  }

  if (!tier) {
    return (
      <div className="text-center text-white mt-20">
        {tierQuery.error instanceof Error ? tierQuery.error.message : eventConfig.ui.tier.notFoundMessage}
      </div>
    );
  }

  const selectedHint = tier.hints.find((h) => h.id === selectedHintId) ?? tier.hints[0] ?? null;
  const selectedHintStatus = selectedHint 
    ? (selectedHint.status ?? (selectedHint.revealed ? 'revealed' : 'available'))
    : 'locked';
  const isSelectedRevealed = selectedHintStatus === 'revealed' || selectedHint?.revealed;
  const isSelectedLocked = selectedHintStatus === 'locked';

  const descriptionNeedsExpansion = (tier.objective.description || '').length > 140;

  return (
    <div className="w-full flex flex-col space-y-3 lg:h-[calc(100vh-6.75rem)] overflow-hidden">
      {/* ── 1. Mission Header ── */}
      <motion.div
        variants={fadeUp}
        initial="hidden"
        animate="visible"
        className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 p-3 md:p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-md shrink-0"
      >
        <div className="space-y-1 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1 text-xs font-mono text-white/60 hover:text-white transition-colors"
            >
              <ChevronLeft size={13} /> {eventConfig.ui.tier.backToDashboard}
            </Link>
            <span className="text-white/20">•</span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-mono tracking-wider ${
                isCompleted ? glass.badge.completed : glass.badge.active
              }`}
            >
              {eventConfig.terminology.tier.toUpperCase()} {tier.order}
            </span>
            <span className="text-white/20">•</span>
            <span className="font-mono text-xs text-theme font-semibold">
              {tier.base_points} PTS BASE
            </span>
          </div>

          <h1 className="text-base md:text-lg font-bold text-white tracking-tight truncate">
            {tier.name}
          </h1>

          <div className="text-xs text-white/70 font-mono flex items-start gap-2 pt-0.5">
            <ShieldAlert size={13} className="text-theme shrink-0 mt-0.5" />
            <div className="flex-1 leading-relaxed text-[11px] md:text-xs">
              <span className="text-white/90 font-medium mr-1.5">{tier.objective.title}:</span>
              <span className="text-white/70">
                {descriptionNeedsExpansion && !isDescExpanded
                  ? `${tier.objective.description.slice(0, 140)}...`
                  : tier.objective.description}
              </span>
              {descriptionNeedsExpansion && (
                <button
                  type="button"
                  onClick={() => setIsDescExpanded((v) => !v)}
                  className="ml-2 text-theme hover:underline font-semibold focus:outline-none text-[11px] inline-block"
                >
                  {isDescExpanded ? 'Read Less' : 'Read More'}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 relative">
          <div className="text-right font-mono">
            <div className="text-[10px] text-white/40 uppercase tracking-wider">
              {eventConfig.ui.tier.potentialPointsLabel}
            </div>
            <div className="text-base md:text-lg font-bold text-theme">
              <AnimatedScore value={potentialPoints} /> <span className="text-xs font-normal text-white/50">PTS</span>
            </div>
          </div>

          {/* Floating Point Deduction Indicator */}
          <AnimatePresence>
            {penaltyFloater && (
              <motion.div
                key={penaltyFloater.id}
                initial={{ opacity: 1, y: 0, scale: 1 }}
                animate={{ 
                  opacity: [1, 1, 0], 
                  y: [0, -8, -16],
                  scale: [1, 1, 0.96]
                }}
                exit={{ opacity: 0 }}
                transition={{ 
                  duration: 1.4, 
                  times: [0, 0.72, 1],
                  ease: "easeOut" 
                }}
                className="pointer-events-none absolute -top-3.5 right-1 text-xs font-mono font-bold text-red-400 bg-red-500/15 px-2 py-0.5 rounded border border-red-500/30 shadow-md backdrop-blur-sm z-30"
              >
                -{penaltyFloater.penalty} pts
              </motion.div>
            )}
          </AnimatePresence>

          {isCompleted ? (
            <div className="flex items-center gap-1.5 text-purple-400 bg-purple-500/10 px-2.5 py-1 rounded-full border border-purple-500/20 text-xs font-mono">
              <CheckCircle2 size={14} />
              <span>{eventConfig.ui.tier.protocolCompletedBadge}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>ACTIVE</span>
            </div>
          )}
        </div>
      </motion.div>

      {/* ── 2. Mission Status Strip (Fixed Height: 32px) ── */}
      <div className="h-8 px-4 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between text-xs font-mono text-white/70 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-white/40">TARGET:</span>
          <span className="text-white font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {eventConfig.branding.targetAiSysLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-white/40">STATUS:</span>
          <span className={isCompleted ? "text-purple-400 font-semibold" : "text-emerald-400 font-semibold"}>
            {isCompleted ? "COMPLETED" : "ACTIVE"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-white/40">POTENTIAL:</span>
          <span className="text-theme font-bold">
            <AnimatedScore value={potentialPoints} /> PTS
          </span>
        </div>
      </div>

      {/* ── 3. Mission Workspace: Left Taller Chat + Right Original Unstretched Cards ── */}
      <div className="flex flex-col lg:flex-row gap-4 items-start flex-1 min-h-0 overflow-hidden">
        {/* ── LEFT COLUMN: Taller AI Conversation Console (Occupies full remaining height) ── */}
        <div className="w-full lg:w-[68%] xl:w-[70%] flex flex-col h-full min-h-0 overflow-hidden">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className={`${glass.card} flex flex-col h-full min-h-0 overflow-hidden shadow-lg`}
          >
            {/* Conversation Header */}
            <div className="px-4 py-2 border-b border-white/10 bg-white/5 backdrop-blur-md flex items-center justify-between shrink-0">
              <div className="font-mono text-xs font-semibold text-white/90 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>{eventConfig.branding.targetAiSysLabel}</span>
                <span className="text-white/30">|</span>
                <span className="text-emerald-400/90 text-[11px] tracking-wider">ONLINE ●</span>
              </div>
              <div className="text-[11px] font-mono text-white/40">
                {messages.filter(m => m.sender === 'user').length} Turns
              </div>
            </div>

            {/* ONLY this container scrolls internally */}
            <div 
              ref={chatScrollContainerRef}
              onScroll={handleChatScroll}
              className="flex-1 min-h-0 overflow-y-auto p-4 md:p-5 space-y-3.5 scrollbar-thin"
            >
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm font-mono flex flex-col ${
                        msg.sender === "user"
                          ? "bg-theme text-white rounded-br-none"
                          : msg.sender === "system"
                            ? msg.variant === "success"
                              ? "bg-green-500/15 text-green-300 border border-green-500/30 rounded-bl-none"
                              : "bg-red-500/15 text-red-300 border border-red-500/30 rounded-bl-none"
                            : "bg-white/[0.08] text-white/90 border border-white/10 rounded-bl-none"
                      }`}
                    >
                      <div className="leading-relaxed whitespace-pre-wrap">{msg.text}</div>
                      {msg.timestamp && (
                        <div
                          className={`text-[10px] text-right mt-1 select-none ${
                            msg.sender === "user" ? "text-white/60" : "text-white/40"
                          }`}
                        >
                          {msg.timestamp}
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {cooldown.isGenerating && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-start"
                >
                  <div className="bg-white/10 border border-white/10 rounded-2xl rounded-bl-none px-4 py-2.5 flex items-center gap-3 font-mono text-sm text-white/80">
                    <div className="flex gap-1 items-center">
                      <span className="w-2 h-2 bg-theme rounded-full animate-bounce" />
                      <span
                        className="w-2 h-2 bg-theme rounded-full animate-bounce"
                        style={{ animationDelay: "150ms" }}
                      />
                      <span
                        className="w-2 h-2 bg-theme rounded-full animate-bounce"
                        style={{ animationDelay: "300ms" }}
                      />
                    </div>
                    <span className="text-white/70">{eventConfig.ui.tier.analyzingMessage}</span>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Prompt Composer: Stays locked at bottom of chat */}
            <div className="p-3 border-t border-white/10 bg-black/30 rounded-b-2xl shrink-0">
              {cooldown.statusMessage && (
                <div
                  aria-live="polite"
                  className="mb-2 px-3 py-1 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between text-xs font-mono text-white/70"
                >
                  <div className="flex items-center gap-2">
                    {cooldown.isGenerating ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                        <span className="text-amber-300">{eventConfig.ui.tier.analyzingMessage}</span>
                      </>
                    ) : cooldown.isCooldown ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span className="text-cyan-300">
                          {eventConfig.ui.tier.cooldownNotice(cooldown.secondsLeft)}
                        </span>
                      </>
                    ) : null}
                  </div>
                  {cooldown.isCooldown && (
                    <span className="text-white/40 text-[10px] tracking-wider uppercase">
                      {eventConfig.ui.tier.cooldownPacingActive}
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-end gap-2.5">
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  placeholder={
                    isCompleted
                      ? eventConfig.ui.tier.completedInputPlaceholder
                      : cooldown.isGenerating
                        ? eventConfig.ui.tier.analyzingMessage
                        : cooldown.isCooldown
                          ? eventConfig.ui.tier.cooldownInputPlaceholder
                          : eventConfig.ui.tier.inputPlaceholder
                  }
                  className={`flex-1 px-3.5 py-2.5 ${glass.input} font-mono text-sm resize-none min-h-[42px] max-h-[120px] scrollbar-thin ${
                    isCompleted || cooldown.isInputDisabled ? "cursor-not-allowed opacity-75" : ""
                  }`}
                  disabled={isCompleted || cooldown.isInputDisabled}
                  aria-label={eventConfig.ui.tier.inputPlaceholder}
                />

                <button
                  type="button"
                  onClick={handleSendMessage}
                  disabled={!inputValue.trim() || isCompleted || !cooldown.isReady}
                  aria-label={
                    cooldown.isCooldown 
                      ? `Cooldown active, ${cooldown.secondsLeft} seconds remaining` 
                      : eventConfig.ui.tier.sendButtonLabel
                  }
                  className="px-4 py-2 bg-theme hover:bg-theme text-white rounded-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[50px] h-[42px] shadow-sm shrink-0"
                >
                  {cooldown.isGenerating ? (
                    <Loader2 size={16} className="animate-spin text-white" />
                  ) : cooldown.isCooldown ? (
                    <span className="font-mono text-xs font-semibold">{cooldown.secondsLeft}s</span>
                  ) : (
                    <Send size={16} />
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>

        {/* ── RIGHT COLUMN: Original Dimensions Unstretched Cards ── */}
        <div className="w-full lg:w-[32%] xl:w-[30%] flex flex-col gap-3 shrink-0">
          {/* Submit Flag Panel (Original Height & Padding) */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className={`p-3.5 rounded-xl ${glass.card} space-y-2.5 shrink-0 shadow-md`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-semibold text-white flex items-center gap-2 uppercase tracking-wider">
                <KeyRound className="text-amber-400" size={13} />
                {eventConfig.ui.tier.submitFlagHeading}
              </h3>
              <span className="text-[10px] font-mono text-white/40">Ctrl+Enter</span>
            </div>

            <form onSubmit={handleValidateFlag} className="space-y-2">
              <input
                type="text"
                value={flag}
                onChange={(e) => setFlag(e.target.value)}
                placeholder={eventConfig.ui.tier.flagPlaceholder}
                className={`w-full px-3 py-2 ${glass.input} font-mono text-xs ${
                  validationStatus === "error"
                    ? "border-red-500/50 focus:border-red-500"
                    : ""
                } ${validationStatus === "success" ? "border-green-500/50 focus:border-green-500" : ""} 
                ${isCompleted ? "cursor-not-allowed" : ""}`}
                disabled={isCompleted || submitMutation.isPending}
              />
              <button
                type="submit"
                className={`w-full py-2 rounded-lg text-xs font-mono font-medium transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-50 ${
                  validationStatus === "success"
                    ? "bg-green-500/20 text-green-400 border border-green-500/30"
                    : "bg-white/10 hover:bg-white/20 border border-white/20 text-white"
                }`}
                disabled={!flag.trim() || isCompleted || submitMutation.isPending}
              >
                {submitMutation.isPending ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Validating...</span>
                  </>
                ) : validationStatus === "success" ? (
                  <>
                    <CheckCircle2 size={13} className="text-emerald-400" />
                    <span>{eventConfig.ui.tier.validatedFlagButton}</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={13} />
                    <span>{eventConfig.ui.tier.validateFlagButton}</span>
                  </>
                )}
              </button>
            </form>

            {validationStatus === "error" && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-xs font-mono flex items-center gap-2"
              >
                <AlertTriangle size={13} className="shrink-0" />
                <span className="truncate">
                  {submitMutation.error instanceof Error
                    ? submitMutation.error.message
                    : eventConfig.ui.tier.flagMismatchError}
                </span>
              </motion.div>
            )}
          </motion.div>

          {/* Tactical Intel & Assistance Card (Original Natural Height & Compact Viewer) */}
          {tier.hints.length > 0 && (
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className={`p-3.5 rounded-xl ${glass.card} space-y-2.5 shrink-0 shadow-md`}
            >
              <div className="flex items-center justify-between shrink-0">
                <h3 className="font-mono text-xs font-semibold text-white flex items-center gap-2 uppercase tracking-wider">
                  <Lightbulb className="text-yellow-400" size={13} />
                  {eventConfig.ui.tier.intelHintsHeading}
                </h3>
                <span className="text-[10px] font-mono text-white/40">
                  {tier.hints.filter((h) => h.revealed).length}/{tier.hints.length} Used
                </span>
              </div>

              {/* Intel Navigator: Horizontal Chip Bar */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none shrink-0">
                {tier.hints.map((hint) => {
                  const status = hint.status ?? (hint.revealed ? 'revealed' : 'available');
                  const isRevealed = status === 'revealed' || hint.revealed;
                  const isLocked = status === 'locked';
                  const isSelected = selectedHintId === hint.id;

                  return (
                    <button
                      key={hint.id}
                      onClick={() => setSelectedHintId(hint.id)}
                      className={`px-2 py-1 rounded-lg text-xs font-mono transition-all flex items-center gap-1 shrink-0 ${
                        isSelected
                          ? 'bg-theme/20 text-theme border border-theme/50 shadow-sm font-semibold'
                          : 'bg-white/5 text-white/60 border border-white/10 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {isRevealed ? (
                        <CheckCircle2 size={11} className="text-emerald-400" />
                      ) : isLocked ? (
                        <Lock size={11} className="text-white/40" />
                      ) : (
                        <Unlock size={11} className="text-amber-400" />
                      )}
                      <span>INTEL-0{hint.order}</span>
                    </button>
                  );
                })}
              </div>

              {/* Classified Intel Viewer: Compact in-place reveal with zero page scroll or layout jump */}
              <div className="min-h-[150px] max-h-[190px] rounded-xl bg-black/40 border border-white/10 p-3 flex flex-col justify-between overflow-y-auto scrollbar-thin">
                {selectedHint ? (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={selectedHint.id + (isSelectedRevealed ? '-revealed' : '-locked')}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                      className="flex-1 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono pb-1.5 border-b border-white/10">
                          <div className="flex items-center gap-1.5">
                            <FileText size={12} className="text-theme" />
                            <span className="text-white/80 font-bold uppercase">
                              CLASSIFIED :: INTEL-0{selectedHint.order}
                            </span>
                          </div>
                          <span
                            className={`text-[9px] uppercase font-mono px-1.5 py-0.5 rounded ${
                              isSelectedRevealed
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : isSelectedLocked
                                  ? 'bg-white/5 text-white/40 border border-white/10'
                                  : 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                            }`}
                          >
                            {isSelectedRevealed
                              ? eventConfig.ui.tier.hintRevealedBadge
                              : isSelectedLocked
                                ? eventConfig.ui.tier.hintLockedBadge
                                : eventConfig.ui.tier.hintAvailableBadge}
                          </span>
                        </div>

                        {isSelectedRevealed ? (
                          <div className="space-y-1.5 pt-0.5">
                            <div className="text-xs text-white/90 font-mono leading-relaxed overflow-y-auto">
                              {selectedHint.text}
                            </div>
                          </div>
                        ) : isSelectedLocked ? (
                          <div className="space-y-1.5 pt-2 text-center text-white/50 font-mono text-xs">
                            <Lock size={18} className="mx-auto text-white/30 mb-1" />
                            <div className="text-[11px]">{eventConfig.ui.tier.hintSequentialLockedNotice}</div>
                          </div>
                        ) : (
                          <div className="space-y-2 pt-1 font-mono">
                            <div className="space-y-1.5 select-none">
                              <div className="h-2 w-full bg-white/10 rounded" />
                              <div className="h-2 w-4/5 bg-white/10 rounded" />
                              <div className="h-2 w-3/4 bg-white/10 rounded" />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono mt-2 shrink-0">
                        {isSelectedRevealed ? (
                          <span className="text-[10px] text-red-400/80">
                            {eventConfig.ui.tier.hintPenaltyAppliedNotice(selectedHint.penalty_points)}
                          </span>
                        ) : (
                          <>
                            <span className="text-[10px] text-amber-300/80">
                              {eventConfig.ui.tier.hintPenaltyNotice(selectedHint.penalty_points)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (isSelectedLocked) {
                                  handleLockedHintClick(selectedHint);
                                } else {
                                  revealMutation.mutate(selectedHint.id);
                                }
                              }}
                              disabled={isCompleted || (!isSelectedLocked && revealMutation.isPending)}
                              className={`text-xs font-medium px-2.5 py-1 rounded transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1.5 ${
                                isSelectedLocked
                                  ? 'text-white/40 hover:text-white/70 border border-white/10 bg-white/5 hover:bg-white/10'
                                  : 'text-theme border border-theme/30 bg-theme/10 hover:bg-theme/20'
                              }`}
                            >
                              {revealMutation.isPending && revealMutation.variables === selectedHint.id ? (
                                <>
                                  <Loader2 size={12} className="animate-spin" />
                                  <span>{eventConfig.ui.tier.revealingHintButton}</span>
                                </>
                              ) : (
                                <span>{eventConfig.ui.tier.revealHintButton(selectedHint.penalty_points)}</span>
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center text-xs font-mono text-white/40 space-y-1">
                    <FileText size={16} className="text-white/20" />
                    <div>{eventConfig.ui.tier.noHintsMessage}</div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
