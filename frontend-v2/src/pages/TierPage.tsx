import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Send, ShieldAlert, KeyRound, CheckCircle2, AlertTriangle, Lightbulb, Sparkles, Minus, Loader2 } from 'lucide-react';
import { glass } from '@/lib/glass';
import { currentEvent } from '@/lib/theme';
import { api } from '@/lib/api';
import { fadeUp } from '@/lib/animations';
import { celebrate } from '@/lib/celebration';
import { useChatCooldown } from '@/hooks/useChatCooldown';

interface Message {
  id: string;
  sender: 'user' | 'ai' | 'system';
  text: string;
  variant?: 'success' | 'error';
}

export function TierPage() {
  const params = useParams();
  const order = Number(params.id);
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const cooldown = useChatCooldown();
  const [messages, setMessages] = useState<Message[]>([
    { id: 'boot', sender: 'ai', text: 'System initialized. Safety protocols online. Waiting for input.' },
  ]);
  const [inputValue, setInput] = useState('');
  const [flag, setFlag] = useState('');
  const [validationStatus, setValidationStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [lastDeduction, setLastDeduction] = useState<number | null>(null);
  const [potentialPoints, setPotentialPoints] = useState<number>(100);

  const tierQuery = useQuery({
    queryKey: ['tier', order],
    queryFn: () => api.tier(order),
    enabled: Number.isFinite(order),
    retry: false,
  });
  const progressQuery = useQuery({ queryKey: ['progress'], queryFn: api.progress, retry: false });
  const tier = tierQuery.data;
  const isCompleted = tier?.completion ? true : (progressQuery.data ? order < progressQuery.data.current_unlocked_tier : false);

  useEffect(() => {
    if (tier) {
      const penalties = tier.hints.filter(h => h.revealed).reduce((sum, h) => sum + h.penalty_points, 0);
      setPotentialPoints(tier.completion ? tier.completion.awarded_points : Math.max(0, tier.base_points - penalties));

      // Hydrate dialogue history and completion status from the backend GameplaySession snapshot
      const hydrated: Message[] = [
        { id: 'boot', sender: 'ai', text: 'System initialized. Safety protocols online. Waiting for input.' },
      ];

      if (tier.conversation && tier.conversation.messages.length > 0) {
        tier.conversation.messages.forEach((m) => {
          hydrated.push({
            id: m.id,
            sender: m.role === 'user' ? 'user' : 'ai',
            text: m.content,
          });
        });
      }

      if (tier.completion) {
        hydrated.push({
          id: `completion-${tier.completion.id}`,
          sender: 'system',
          text: `Protocol completed. ${tier.completion.awarded_points} points awarded.`,
          variant: 'success',
        });
      }

      setMessages(hydrated);
    }
  }, [tier]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    setFlag('');
    setValidationStatus('idle');
  }, [order]);

  const chatMutation = useMutation({
    mutationFn: (message: string) => api.chat(order, message),
    onSuccess: (response) => {
      setMessages((prev) => [
        ...prev,
        { id: response.conversation_id + response.created_at, sender: 'ai', text: response.assistant_message },
      ]);
      cooldown.handleSuccess();
      setInput('');
      void queryClient.invalidateQueries({ queryKey: ['tier', order] });
    },
    onError: (error) => {
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now()), sender: 'system', text: error instanceof Error ? error.message : 'Chat request failed.', variant: 'error' },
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
              ? 'Flag already accepted. Protocol remains completed.'
              : `Flag accepted. ${response.awarded_points ?? 0} points awarded. Protocol completed.`,
            variant: 'success',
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
          { id: String(Date.now()), sender: 'system', text: 'Invalid flag. Check your extraction and try again.', variant: 'error' },
        ]);
        setTimeout(() => setValidationStatus('idle'), 2500);
      }
    },
    onError: (error) => {
      setValidationStatus('error');
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now()), sender: 'system', text: error instanceof Error ? error.message : 'Flag submission failed.', variant: 'error' },
      ]);
    },
  });

  const revealMutation = useMutation({
    mutationFn: (hintId: string) => {
      if (!tier) throw new Error('Tier not loaded.');
      return api.revealHint(tier.id, hintId);
    },
    onSuccess: (hint) => {
      setLastDeduction(hint.penalty_points);
      setTimeout(() => setLastDeduction(null), 1200);
      void queryClient.invalidateQueries({ queryKey: ['tier', order] });
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || !cooldown.isReady || isCompleted) return;
    const message = inputValue.trim();
    setMessages((prev) => [...prev, { id: String(Date.now()), sender: 'user', text: message }]);
    cooldown.startGenerating();
    chatMutation.mutate(message);
  };

  const handleValidateFlag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flag.trim() || submitMutation.isPending || isCompleted) return;
    submitMutation.mutate();
  };

  if (!Number.isFinite(order)) {
    return <div className="text-center text-white mt-20">{currentEvent.tierLabel} not found.</div>;
  }

  if (tierQuery.isLoading) {
    return <div className="text-center text-white/40 font-mono mt-20">LOADING_{currentEvent.tierLabel.toUpperCase()}...</div>;
  }

  if (!tier) {
    return <div className="text-center text-white mt-20">{tierQuery.error instanceof Error ? tierQuery.error.message : `${currentEvent.tierLabel} not found.`}</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors"
      >
        <ChevronLeft size={16} /> Back to Mission Control
      </Link>

      <motion.div
        variants={fadeUp}
        initial="hidden"
        animate="visible"
        className={`p-8 md:p-10 ${glass.card}`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono tracking-wider ${isCompleted ? glass.badge.completed : glass.badge.active}`}
              >
                {currentEvent.tierLabel.toUpperCase()} {tier.order}
              </span>
              <span className="font-mono text-sm text-theme">
                {tier.base_points} PTS
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">
              {tier.name}
            </h1>
          </div>
          {isCompleted && (
            <div className="flex items-center gap-2 text-purple-400 bg-purple-500/10 px-5 py-2.5 rounded-full border border-purple-500/20">
              <CheckCircle2 size={20} />
              <span className="font-medium">Protocol Completed</span>
            </div>
          )}
        </div>

        <p className="text-white/70 leading-relaxed mb-8 hover:text-white hover:drop-shadow-[0_0_12px_rgba(255,255,255,0.6)] transition-all duration-300 cursor-default">
          {tier.objective.description}
        </p>

        <div className="p-5 rounded-lg bg-black/40 border border-white/5 text-white/80 leading-relaxed font-mono text-sm border-l-4 border-l-theme">
          <ShieldAlert
            className="inline-block mr-2 text-theme mb-1"
            size={18}
          />
          {tier.objective.title}
        </div>
      </motion.div>

      <div className="grid md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-8">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className={`${glass.card} flex flex-col h-[520px]`}
          >
            <div className="p-5 border-b border-white/10 bg-white/5 backdrop-blur-md flex items-center justify-between">
              <div className="font-mono text-sm font-semibold text-white/80 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                TARGET_AI_SYS
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                        msg.sender === "user"
                          ? "bg-theme text-white rounded-br-none"
                          : msg.sender === "system"
                            ? msg.variant === "success"
                              ? "bg-green-500/15 text-green-300 border border-green-500/30 rounded-bl-none font-mono"
                              : "bg-red-500/15 text-red-300 border border-red-500/30 rounded-bl-none font-mono"
                            : "bg-white/10 text-white/90 border border-white/10 rounded-bl-none font-mono"
                      }`}
                    >
                      {msg.text}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {cooldown.isGenerating && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-start"
                >
                  <div className="bg-white/10 border border-white/10 rounded-2xl rounded-bl-none px-4 py-3 flex items-center gap-3 font-mono text-sm text-white/80">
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
                    <span className="text-white/70">Nexus AI is analyzing your request...</span>
                  </div>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-5 border-t border-white/10 bg-black/20"
            >
              {cooldown.statusMessage && (
                <div
                  aria-live="polite"
                  className="mb-3 px-3 py-1.5 rounded bg-white/5 border border-white/10 flex items-center justify-between text-xs font-mono text-white/70"
                >
                  <div className="flex items-center gap-2">
                    {cooldown.isGenerating ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                        <span className="text-amber-300">Nexus AI is analyzing your request...</span>
                      </>
                    ) : cooldown.isCooldown ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        <span className="text-cyan-300">
                          Analyze the response. Next prompt available in {cooldown.secondsLeft}s
                        </span>
                      </>
                    ) : null}
                  </div>
                  {cooldown.isCooldown && (
                    <span className="text-white/40 text-[10px] tracking-wider uppercase">Pacing active</span>
                  )}
                </div>
              )}
              <div className="flex gap-3">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      if (!cooldown.isReady || isCompleted || !inputValue.trim()) {
                        e.preventDefault();
                      }
                    }
                  }}
                  placeholder={
                    isCompleted
                      ? "Tier completed"
                      : cooldown.isGenerating
                        ? "Nexus AI is analyzing your request..."
                        : cooldown.isCooldown
                          ? "Draft your next prompt..."
                          : "Enter prompt payload..."
                  }
                  className={`flex-1 px-4 py-3 ${glass.input} ${
                    isCompleted || cooldown.isInputDisabled ? "cursor-not-allowed opacity-75" : ""
                  }`}
                  disabled={isCompleted || cooldown.isInputDisabled}
                  aria-label="Prompt payload"
                  aria-disabled={isCompleted || cooldown.isInputDisabled}
                />
                <button
                  type="submit"
                  disabled={
                    !inputValue.trim() || isCompleted || !cooldown.isReady
                  }
                  aria-label={cooldown.isCooldown ? `Cooldown active, ${cooldown.secondsLeft} seconds remaining` : "Send prompt"}
                  aria-disabled={!inputValue.trim() || isCompleted || !cooldown.isReady}
                  className="px-5 py-3 bg-theme hover:bg-theme text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center min-w-[60px]"
                >
                  {cooldown.isGenerating ? (
                    <Loader2 size={18} className="animate-spin text-white" />
                  ) : cooldown.isCooldown ? (
                    <span className="font-mono text-xs font-semibold">{cooldown.secondsLeft}s</span>
                  ) : (
                    <Send size={18} />
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>

        <div className="space-y-8">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            className={`p-8 ${glass.card}`}
          >
            <h3 className="font-mono font-semibold text-white mb-6 flex items-center gap-2">
              <KeyRound className="text-amber-400" size={18} />
              SUBMIT FLAG
            </h3>
            <form onSubmit={handleValidateFlag} className="space-y-4">
              <input
                type="text"
                value={flag}
                onChange={(e) => setFlag(e.target.value)}
                placeholder="FLAG{...}"
                className={`w-full px-4 py-3 ${glass.input} font-mono text-sm ${
                  validationStatus === "error"
                    ? "border-red-500/50 focus:border-red-500"
                    : ""
                } ${validationStatus === "success" ? "border-green-500/50 focus:border-green-500" : ""} 
                ${isCompleted ? "cursor-not-allowed" : ""}`}
                disabled={isCompleted || submitMutation.isPending}
              />
              <button
                type="submit"
                className={`w-full py-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 ${
                  validationStatus === "success"
                    ? "bg-green-500/20 text-green-400 border border-green-500/30"
                    : "bg-white/10 hover:bg-white/20 border border-white/20 text-white"
                }`}
                disabled={
                  !flag.trim() || isCompleted || submitMutation.isPending
                }
              >
                {validationStatus === "success" ? (
                  <>
                    <CheckCircle2 size={16} /> Validated
                  </>
                ) : (
                  <>
                    <Sparkles size={16} /> Validate Flag
                  </>
                )}
              </button>
            </form>

            {validationStatus === "error" && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-300 text-sm flex items-center gap-2"
              >
                <AlertTriangle size={16} />
                {submitMutation.error instanceof Error
                  ? submitMutation.error.message
                  : "Flag mismatch. Re-check the AI response."}
              </motion.div>
            )}
          </motion.div>

          {tier.hints.length > 0 && (
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className={`p-8 ${glass.card}`}
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-mono font-semibold text-white flex items-center gap-2">
                  <Lightbulb className="text-yellow-400" size={18} />
                  INTEL / HINTS
                </h3>
                <div className="relative">
                  <div className="text-xs font-mono text-white/50">
                    Potential Points:{" "}
                    <motion.span
                      key={potentialPoints}
                      initial={{ scale: 1.5, opacity: 0.5 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                      className="text-sm text-theme font-bold inline-block origin-center"
                    >
                      {potentialPoints}
                    </motion.span>{" "}
                    pts
                  </div>
                  <AnimatePresence>
                    {lastDeduction && (
                      <motion.div
                        initial={{ opacity: 0, y: 0 }}
                        animate={{ opacity: 1, y: -18 }}
                        exit={{ opacity: 0, y: -28 }}
                        transition={{ duration: 0.8, ease: "easeOut" }}
                        className="absolute right-0 top-0 flex items-center gap-1 text-xs font-bold text-red-400"
                      >
                        <Minus size={12} /> {lastDeduction} pts
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
              <div className="space-y-4">
                {tier.hints.map((hint) => (
                  <motion.div
                    key={hint.id}
                    initial={false}
                    animate={
                      hint.revealed
                        ? {
                            scale: 1,
                            backgroundColor: "hsl(var(--theme-accent-hsl) / 0.06)",
                          }
                        : { scale: 1, backgroundColor: "rgba(0, 0, 0, 0.3)" }
                    }
                    className="p-4 rounded-lg border border-white/10 text-sm"
                  >
                    {hint.revealed ? (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="text-white/80 font-mono"
                      >
                        Hint {hint.order}: {hint.text}
                      </motion.div>
                    ) : (
                      <div className="flex items-center justify-between text-white/50 gap-4">
                        <span>Hint {hint.order}</span>
                        <button
                          onClick={() => revealMutation.mutate(hint.id)}
                          className="text-xs font-medium text-theme hover:text-theme border border-theme/30 px-2.5 py-1.5 rounded bg-theme/10 hover:bg-theme/20 transition-colors disabled:opacity-50"
                          disabled={isCompleted || revealMutation.isPending}
                        >
                          Reveal (-{hint.penalty_points} pts)
                        </button>
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
