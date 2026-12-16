import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { 
  ChevronLeft, 
  Send, 
  CheckCircle2, 
  AlertTriangle, 
  Loader2,
  Lock,
  Unlock,
  FileText,
  Bug,
  Skull
} from 'lucide-react';
import { useEventConfig } from '@/lib/experience-context';
import { api, type HintState } from '@/lib/api';
import { fadeUp } from '@/lib/animations';
import { celebrate } from '@/lib/celebration';
import { useChatCooldown } from '@/hooks/useChatCooldown';
import { useToast } from '@/components/toast-context';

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

/**
 * Route entry for `/tier/:id`. Keying the workspace by tier order gives each tier a fresh
 * component, so per-tier state (typed flag, validation status, local notices, expanded
 * description) resets on navigation without an effect.
 */
export function TierPage() {
  const params = useParams();
  return <TierWorkspace key={params.id} order={Number(params.id)} />;
}

/** The hint to show when the participant hasn't picked one: first available, else last revealed. */
function defaultHintId(hints: HintState[]): string | null {
  const firstAvailable = hints.find((h) => h.status === 'available' || (!h.revealed && !h.status));
  if (firstAvailable) return firstAvailable.id;
  const lastRevealed = [...hints].reverse().find((h) => h.revealed || h.status === 'revealed');
  return (lastRevealed ?? hints[0])?.id ?? null;
}

function TierWorkspace({ order }: { order: number }) {
  const eventConfig = useEventConfig();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  
  const chatScrollContainerRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef<number>(1);
  const userHasScrolledUpRef = useRef<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cooldown = useChatCooldown();
  
  // Messages this session added that the server's conversation doesn't contain (yet):
  // the pending prompt and reply until the refetch lands, plus flag/error notices.
  const [localMessages, setLocalMessages] = useState<Message[]>([]);
  const [inputValue, setInput] = useState('');
  const [flag, setFlag] = useState('');
  const [validationStatus, setValidationStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [chosenHintId, setSelectedHintId] = useState<string | null>(null);
  const [isDescExpanded, setIsDescExpanded] = useState<boolean>(false);
  const [penaltyFloater, setPenaltyFloater] = useState<{ id: string; penalty: number } | null>(null);
  const [bootTimestamp] = useState(() => formatTimestamp());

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

  // Derived from the server snapshot (never copied into state by an effect).
  const potentialPoints = useMemo(() => {
    if (!tier) return 0;
    if (tier.completion) return tier.completion.awarded_points;
    const penalties = tier.hints.filter((h) => h.revealed).reduce((sum, h) => sum + h.penalty_points, 0);
    return Math.max(0, tier.base_points - penalties);
  }, [tier]);

  const selectedHintId =
    tier && chosenHintId && tier.hints.some((h) => h.id === chosenHintId)
      ? chosenHintId
      : tier ? defaultHintId(tier.hints) : null;

  const messages = useMemo<Message[]>(() => {
    const fromServer: Message[] = [
      { id: 'boot', sender: 'ai', text: eventConfig.ui.tier.bootMessage, timestamp: bootTimestamp },
    ];
    for (const m of tier?.conversation?.messages ?? []) {
      fromServer.push({
        id: m.id,
        sender: m.role === 'user' ? 'user' : 'ai',
        text: m.content,
        timestamp: formatTimestamp(m.created_at),
      });
    }
    if (tier?.completion) {
      fromServer.push({
        id: `completion-${tier.completion.id}`,
        sender: 'system',
        text: eventConfig.ui.tier.flagAcceptedMessage(tier.completion.awarded_points),
        variant: 'success',
        timestamp: formatTimestamp(tier.completion.solved_at),
      });
    }
    return [...fromServer, ...localMessages];
  }, [tier, localMessages, bootTimestamp, eventConfig.ui.tier]);

  const addLocal = (message: Omit<Message, 'id' | 'timestamp'>): string => {
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setLocalMessages((prev) => [...prev, { ...message, id, timestamp: formatTimestamp() }]);
    return id;
  };

  /** Refetch the tier, then drop local copies that the server snapshot now contains. */
  const syncWithServer = async (localIds: string[]) => {
    await queryClient.invalidateQueries({ queryKey: ['tier', order] });
    setLocalMessages((prev) => prev.filter((m) => !localIds.includes(m.id)));
  };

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

  const pendingPromptIdRef = useRef<string | null>(null);

  const chatMutation = useMutation({
    mutationFn: (message: string) => api.chat(order, message),
    onSuccess: (response) => {
      const replyId = addLocal({ sender: 'ai', text: response.assistant_message });
      const promptId = pendingPromptIdRef.current;
      pendingPromptIdRef.current = null;
      cooldown.handleSuccess();
      setInput('');
      void syncWithServer(promptId ? [promptId, replyId] : [replyId]);
    },
    onError: (error) => {
      // The backend keeps the prompt even when the model fails; the refetch shows it.
      const promptId = pendingPromptIdRef.current;
      pendingPromptIdRef.current = null;
      addLocal({
        sender: 'system',
        text: error instanceof Error ? error.message : eventConfig.ui.tier.chatRequestFailedError,
        variant: 'error',
      });
      cooldown.handleFailure();
      void syncWithServer(promptId ? [promptId] : []);
    },
  });

  const submitMutation = useMutation({
    mutationFn: () => api.submitFlag(order, flag.trim()),
    onSuccess: (response) => {
      // `correct` is the comparison result even for an already-solved tier, so a wrong guess
      // on a solved tier is shown as invalid, never as a success.
      if (response.correct) {
        celebrate();
        setValidationStatus('success');
        const noticeId = addLocal({
          sender: 'system',
          text: response.already_solved
            ? eventConfig.ui.tier.flagAlreadyAcceptedMessage
            : eventConfig.ui.tier.flagAcceptedMessage(response.awarded_points ?? 0),
          variant: 'success',
        });
        // The refetched tier carries the completion notice; drop the local one then.
        void syncWithServer(response.already_solved ? [] : [noticeId]);
        void queryClient.invalidateQueries({ queryKey: ['progress'] });
        void queryClient.invalidateQueries({ queryKey: ['tiers'] });
        void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      } else {
        setValidationStatus('error');
        addLocal({ sender: 'system', text: eventConfig.ui.tier.invalidFlagMessage, variant: 'error' });
        setTimeout(() => setValidationStatus('idle'), 2500);
      }
    },
    onError: (error) => {
      setValidationStatus('error');
      addLocal({
        sender: 'system',
        text: error instanceof Error ? error.message : eventConfig.ui.tier.flagSubmissionError,
        variant: 'error',
      });
    },
  });

  // Global Ctrl+Enter / Cmd+Enter listener for Flag Submission
  const submitFlag = submitMutation.mutate;
  const isSubmitting = submitMutation.isPending;
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (flag.trim() && !isCompleted && !isSubmitting) {
          e.preventDefault();
          submitFlag();
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [flag, isCompleted, isSubmitting, submitFlag]);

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
    pendingPromptIdRef.current = addLocal({ sender: 'user', text: message });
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
        className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-lg bg-[var(--surface)] border border-[var(--hud-border-red)] shadow-[0_0_15px_var(--red-glow)] backdrop-blur-md shrink-0 relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-1 h-full bg-red-500/80"></div>
        <div className="flex items-center gap-4 flex-1 min-w-0 z-10">
          <div className="hidden md:flex shrink-0 items-center justify-center w-16 h-16 bg-red-950/40 border border-red-500/50" style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}>
            <Bug className="text-red-500 w-8 h-8" />
          </div>
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-xs font-mono text-white/60 hover:text-white transition-colors"
              >
                <ChevronLeft size={13} /> Back to Mission Control
              </Link>
              <span className="text-white/20">•</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono tracking-wider bg-red-950/60 text-red-400 border border-red-500/30 uppercase`}
              >
                PROTOCOL {tier.order}
              </span>
              <span className="text-white/20">•</span>
              <span className="font-mono text-xs text-blue-400 font-semibold">
                {tier.base_points} PTS BASE
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-bold text-white tracking-wide truncate">
              {tier.name}
            </h1>

            <div className="text-xs text-white/70 font-mono flex items-start gap-2 pt-0.5">
              <div className="flex-1 leading-relaxed text-[11px] md:text-xs">
                <span className="text-white/70">
                  {descriptionNeedsExpansion && !isDescExpanded
                    ? `${tier.objective.description.slice(0, 140)}...`
                    : tier.objective.description}
                </span>
                {descriptionNeedsExpansion && (
                  <button
                    type="button"
                    onClick={() => setIsDescExpanded((v) => !v)}
                    className="ml-2 text-blue-400 hover:underline font-semibold focus:outline-none text-[11px] inline-block"
                  >
                    {isDescExpanded ? 'Read Less' : 'Read More'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6 shrink-0 relative z-10 pl-4 border-l border-white/10">
          <div className="text-right font-mono">
            <div className="text-[10px] text-white/40 uppercase tracking-wider">
              POTENTIAL POINTS:
            </div>
            <div className="text-xl md:text-2xl font-bold text-red-500 tracking-wider">
              <AnimatedScore value={potentialPoints} /> <span className="text-sm font-normal text-white/50">PTS</span>
            </div>
          </div>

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
                transition={{ duration: 1.4, times: [0, 0.72, 1], ease: "easeOut" }}
                className="pointer-events-none absolute -top-3.5 right-1 text-xs font-mono font-bold text-red-400 bg-red-950/80 px-2 py-0.5 rounded border border-red-500/50 shadow-[0_0_10px_var(--red-glow)] z-30"
              >
                -{penaltyFloater.penalty} pts
              </motion.div>
            )}
          </AnimatePresence>

          {isCompleted ? (
            <div className="flex items-center gap-1.5 text-purple-400 bg-purple-950/40 px-3 py-1.5 rounded-full border border-purple-500/40 text-xs font-mono shadow-[0_0_10px_rgba(168,85,247,0.4)]">
              <CheckCircle2 size={14} />
              <span>COMPLETED</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-blue-400 bg-blue-950/40 px-3 py-1.5 rounded-full border border-blue-500/40 text-xs font-mono shadow-[0_0_10px_var(--blue-glow)]">
              <Skull size={14} />
              <span>ACTIVE</span>
            </div>
          )}
        </div>
      </motion.div>

      {/* ── 2. Mission Status Strip ── */}
      <div className="h-8 px-4 rounded-lg bg-[var(--surface-elevated)] border border-[var(--hud-border)] shadow-[0_0_10px_var(--blue-glow)] flex items-center justify-between text-xs font-mono text-white/70 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-white/40">TARGET:</span>
          <span className="text-white font-semibold flex items-center gap-1.5 uppercase">
            <span className="w-2 h-2 rounded-full bg-blue-400 shadow-[0_0_5px_var(--blue)] animate-pulse" />
            {eventConfig.branding.targetAiSysLabel}
          </span>
        </div>
        <div className="flex items-center gap-2 border-l border-r border-blue-500/30 px-6">
          <span className="text-white/40">STATUS:</span>
          <span className={isCompleted ? "text-purple-400 font-semibold uppercase" : "text-blue-400 font-semibold uppercase"}>
            {isCompleted ? "COMPLETED" : "ACTIVE"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-white/40">POTENTIAL:</span>
          <span className="text-red-500 font-bold">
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
              <div className="text-[11px] font-mono text-white/50 uppercase tracking-wider">
                {messages.filter(m => m.sender === 'user').length} TURNS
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
                            : "bg-blue-950/30 text-white/90 border border-blue-500/30 shadow-[0_0_10px_var(--blue-glow)]"
                      }`}
                    >
                      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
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

              {cooldown.isGenerating && (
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

            {/* Prompt Composer: Stays locked at bottom of chat */}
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
                  onClick={handleSendMessage}
                  disabled={!inputValue.trim() || isCompleted || !cooldown.isReady}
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
          </motion.div>
        </div>

        {/* ── RIGHT COLUMN: Original Dimensions Unstretched Cards ── */}
        <div className="w-full lg:w-[32%] xl:w-[30%] flex flex-col gap-4 shrink-0">
          {/* Submit Flag Panel (Original Height & Padding) */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className={`p-4 rounded-lg bg-[var(--surface)] border border-[var(--hud-border)] space-y-4 shrink-0 shadow-[0_0_10px_var(--blue-glow)] relative overflow-hidden`}
          >
            <div className="absolute top-0 right-0 w-16 h-1 bg-blue-500/50"></div>
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                <Bug className="text-red-500" size={14} />
                {eventConfig.ui.tier.submitFlagHeading}
              </h3>
              <span className="text-[10px] font-mono text-white/40">Ctrl+Enter</span>
            </div>

            <form onSubmit={handleValidateFlag} className="space-y-3">
              <input
                type="text"
                value={flag}
                onChange={(e) => setFlag(e.target.value)}
                placeholder={eventConfig.ui.tier.flagPlaceholder}
                className={`w-full px-4 py-2.5 bg-black/40 border border-white/10 focus:border-blue-500/50 focus:shadow-[0_0_10px_var(--blue-glow)] rounded text-white font-mono text-sm outline-none transition-all ${
                  validationStatus === "error"
                    ? "border-red-500/50 focus:border-red-500 focus:shadow-[0_0_10px_var(--red-glow)]"
                    : ""
                } ${validationStatus === "success" ? "border-green-500/50" : ""} 
                ${isCompleted ? "cursor-not-allowed" : ""}`}
                disabled={isCompleted || submitMutation.isPending}
              />
              <button
                type="submit"
                className={`w-full py-2.5 rounded text-sm font-mono font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-50 ${
                  validationStatus === "success"
                    ? "bg-green-950/40 text-green-400 border border-green-500/40"
                    : "bg-blue-950/30 hover:bg-blue-900/40 border border-blue-500/40 text-blue-300 hover:shadow-[0_0_15px_var(--blue-glow)]"
                }`}
                disabled={!flag.trim() || isCompleted || submitMutation.isPending}
              >
                {submitMutation.isPending ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Validating...</span>
                  </>
                ) : validationStatus === "success" ? (
                  <>
                    <CheckCircle2 size={14} />
                    <span>{eventConfig.ui.tier.validatedFlagButton}</span>
                  </>
                ) : (
                  <>
                    <Bug size={14} />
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
              className={`p-4 rounded-lg bg-[var(--surface)] border border-[var(--hud-border)] flex flex-col min-h-0 shrink-0 shadow-[0_0_10px_var(--blue-glow)] relative overflow-hidden flex-1 max-h-full mt-1`}
            >
              <div className="absolute top-0 right-0 w-16 h-1 bg-blue-500/50"></div>
              <div className="flex items-center justify-between shrink-0 mb-4">
                <h3 className="font-mono text-xs font-bold text-white flex items-center gap-2 uppercase tracking-wider">
                  <Skull className="text-blue-400" size={14} />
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
                      className={`px-3 py-1.5 rounded text-xs font-mono transition-all flex items-center gap-1.5 shrink-0 ${
                        isSelected
                          ? 'bg-red-950/60 text-red-400 border border-red-500/50 shadow-[0_0_10px_var(--red-glow)] font-bold'
                          : 'bg-white/5 text-white/50 border border-white/10 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {isRevealed ? (
                        <CheckCircle2 size={12} className="text-blue-400" />
                      ) : isLocked ? (
                        <Lock size={12} className="text-white/30" />
                      ) : (
                        <Unlock size={12} className="text-red-400" />
                      )}
                      <span>INTEL-0{hint.order}</span>
                    </button>
                  );
                })}
              </div>

              {/* Classified Intel Viewer: Compact in-place reveal with zero page scroll or layout jump */}
              <div className="min-h-[150px] max-h-[190px] rounded bg-black/40 border border-white/10 p-4 flex flex-col justify-between overflow-y-auto scrollbar-thin mt-2">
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
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-[11px] font-mono pb-2 border-b border-red-500/20">
                          <div className="flex items-center gap-1.5">
                            <FileText size={12} className="text-red-400" />
                            <span className="text-white/80 font-bold uppercase">
                              CLASSIFIED :: INTEL-0{selectedHint.order}
                            </span>
                          </div>
                          <span
                            className={`text-[9px] uppercase font-mono px-2 py-0.5 rounded ${
                              isSelectedRevealed
                                ? 'bg-blue-950/40 text-blue-400 border border-blue-500/40'
                                : isSelectedLocked
                                  ? 'bg-white/5 text-white/40 border border-white/10'
                                  : 'bg-red-950/40 text-red-400 border border-red-500/40'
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

                      <div className="pt-3 border-t border-red-500/20 flex items-center justify-between text-xs font-mono mt-3 shrink-0">
                        {isSelectedRevealed ? (
                          <span className="text-[10px] text-red-400/80">
                            {eventConfig.ui.tier.hintPenaltyAppliedNotice(selectedHint.penalty_points)}
                          </span>
                        ) : (
                          <>
                            <span className="text-[10px] text-red-400/80">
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
                              className={`text-xs font-bold px-3 py-1.5 rounded transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1.5 ${
                                isSelectedLocked
                                  ? 'text-white/40 hover:text-white/70 border border-white/10 bg-white/5 hover:bg-white/10'
                                  : 'text-red-400 border border-red-500/40 bg-red-950/40 hover:bg-red-900/50 hover:shadow-[0_0_10px_var(--red-glow)]'
                              }`}
                            >
                              {revealMutation.isPending && revealMutation.variables === selectedHint.id ? (
                                <>
                                  <Loader2 size={12} className="animate-spin" />
                                  <span>DECRYPTING...</span>
                                </>
                              ) : (
                                <span>Decrypt (-{selectedHint.penalty_points} pts)</span>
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
