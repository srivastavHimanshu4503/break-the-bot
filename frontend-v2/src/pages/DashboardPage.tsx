import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'wouter';
import { Trophy, Zap, ChevronRight, Lock, Medal, Skull, Bug, Network } from 'lucide-react';
import { glass } from '@/lib/glass';
import { staggerContainer, fadeUp } from '@/lib/animations';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ParticipantTier } from '@/lib/api';
import { useEventConfig } from '@/lib/experience-context';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { LIVE_REFRESH_INTERVAL_MS } from '@/lib/constants';

// Counts up to the value over 1 s; shows it at once when the player reduces motion.
const AnimatedNumber = ({ value }: { value: number }) => {
  const [displayValue, setDisplayValue] = useState(0);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) return;
    let start = 0;
    const duration = 1000;
    const increment = value / (duration / 16);

    const timer = setInterval(() => {
      start += increment;
      if (start >= value) {
        setDisplayValue(value);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(start));
      }
    }, 16);

    return () => clearInterval(timer);
  }, [value, reduced]);

  return <span>{reduced ? value : displayValue}</span>;
};

export function DashboardPage() {
  const eventConfig = useEventConfig();
  const queryClient = useQueryClient();
  // Polled so a briefing (story) or status change made by an admin mid-event reaches players.
  const eventQuery = useQuery({
    queryKey: ['event'],
    queryFn: api.event,
    refetchInterval: LIVE_REFRESH_INTERVAL_MS,
  });
  const progressQuery = useQuery({ queryKey: ['progress'], queryFn: api.progress, retry: false });
  const tiersQuery = useQuery({ queryKey: ['tiers'], queryFn: api.tiers });
  const leaderboardQuery = useQuery({ queryKey: ['leaderboard'], queryFn: api.leaderboard });
  const enterEvent = useMutation({
    mutationFn: api.enterEvent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['progress'] });
      void queryClient.invalidateQueries({ queryKey: ['tiers'] });
      void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
  });

  const [, setLocation] = useLocation();
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  const event = eventQuery.data;
  // The admin-edited event story wins; the experience pack's description is the fallback.
  const briefing = event?.story?.trim() || eventConfig.story.description;
  const descriptionNeedsExpansion = briefing.length > 140;

  const handleEnterEvent = () => {
    if (!eventQuery.data) return;
    const eventId = eventQuery.data.id;
    setLocation(`/events/${eventId}/prologue`);
  };

  const progress = progressQuery.data;
  const tiers = tiersQuery.data ?? [];
  const leaderboard = leaderboardQuery.data;
  const myData = leaderboard?.me;
  const activeAgents = leaderboard?.entries.length ?? 0;
  const unlockedTier = progress?.current_unlocked_tier ?? 0;
  const completedTiers = Math.max(0, unlockedTier - 1);

  const statusFor = (tier: ParticipantTier) => {
    if (tier.order < unlockedTier) return 'completed';
    if (tier.order === unlockedTier || !progress) return 'active';
    return 'locked';
  };

  if (eventQuery.isLoading || tiersQuery.isLoading || leaderboardQuery.isLoading) {
    return <div className="text-center text-white/40 font-mono mt-20">{eventConfig.ui.dashboard.syncingPrefix}{eventConfig.terminology.tier.toUpperCase()}_CENTER...</div>;
  }

  return (
    <div className="space-y-12">
      {/* Mission Briefing */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`p-10 ${glass.card} overflow-hidden`}
      >
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <Network size={120} />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-4">
              <span className={`px-3 py-1 rounded-sm font-mono text-xs tracking-wider ${glass.badge.live}`}>
                {event?.status === 'live' ? `${eventConfig.ui.dashboard.liveBadgePrefix} ${eventConfig.terminology.tier.toUpperCase()} CENTER` : (event?.status ?? 'NO EVENT').toUpperCase()}
              </span>
              <span className="font-mono text-xs text-white/50">{new Date().toISOString().split('T')[0]}</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-4 leading-tight">
              {event?.name || eventConfig.story.title}
            </h1>
            <div className="text-base md:text-lg text-white/70 leading-relaxed hover:text-white hover:drop-shadow-[0_0_12px_rgba(255,255,255,0.6)] transition-all duration-300 cursor-default whitespace-pre-wrap">
              {descriptionNeedsExpansion && !isDescExpanded
                ? `${briefing.slice(0, 140)}...`
                : briefing}
              {descriptionNeedsExpansion && (
                <button
                  type="button"
                  onClick={() => setIsDescExpanded((v) => !v)}
                  className="ml-2 text-theme hover:underline font-semibold focus:outline-none text-sm inline-block"
                >
                  {isDescExpanded ? 'Read Less' : 'Read More'}
                </button>
              )}
            </div>
            {!progress && event?.status === 'live' && (
              <button
                onClick={handleEnterEvent}
                disabled={enterEvent.isPending}
                className="mt-6 px-5 py-3 bg-theme hover:bg-theme/[0.8] text-white rounded-lg transition-colors font-medium disabled:opacity-50"
              >
                {enterEvent.isPending ? eventConfig.ui.dashboard.enteringEventButton : eventConfig.ui.dashboard.enterEventButton}
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Metrics Row */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 md:grid-cols-4 gap-6"
      >
        {[
          { label: eventConfig.ui.dashboard.metrics.rank, value: myData?.rank ?? 0, icon: Trophy, color: 'text-yellow-400' },
          { label: eventConfig.ui.dashboard.metrics.points, value: progress?.total_score ?? myData?.total_score ?? 0, icon: Zap, color: 'text-theme' },
          { label: eventConfig.ui.dashboard.metrics.tiersCleared, value: completedTiers, icon: Bug, color: 'text-theme' },
          { label: eventConfig.ui.dashboard.metrics.activeAgents, value: activeAgents, icon: Skull, color: 'text-theme' }
        ].map((stat, i) => (
          <motion.div key={i} variants={fadeUp} className={`p-6 ${glass.card}`}>
            <div className="flex items-start justify-between mb-4">
              <stat.icon className={`${stat.color} opacity-80`} size={24} />
            </div>
            <div className="text-3xl font-mono font-bold text-white mb-1">
              <AnimatedNumber value={stat.value} />
            </div>
            <div className="text-sm font-medium text-white/50 uppercase tracking-wider">
              {stat.label}
            </div>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-10">
        {/* Mission Progress */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-mono font-semibold text-white flex items-center gap-2 mb-8 uppercase">
            <Network className="text-theme" size={20} />
            {eventConfig.ui.dashboard.activeTiersHeading}
          </h2>

          <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-5">
            {tiers.map((tier) => {
              const status = statusFor(tier);
              return (
              <motion.div key={tier.id} variants={fadeUp}>
                {status === 'locked' ? (
                  <div className={`p-7 ${glass.card} opacity-60`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                          <Lock size={18} className="text-white/40" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-white/60">{eventConfig.terminology.tier} {tier.order}: {tier.name}</h3>
                          <div className="text-sm text-white/40">{tier.base_points} PTS</div>
                        </div>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs uppercase tracking-wide ${glass.badge.locked}`}>
                        Locked
                      </span>
                    </div>
                  </div>
                ) : (
                  <Link href={`/tier/${tier.order}`}>
                    <div className={`p-7 ${glass.card} ${glass.cardHover} cursor-pointer group`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            status === 'completed' ? 'bg-theme/[0.12] text-theme' : 'bg-theme/[0.2] text-theme'
                          }`}>
                            {status === 'completed' ? <Trophy size={18} /> : <Zap size={18} />}
                          </div>
                          <div>
                            <h3 className="font-semibold text-white group-hover:text-theme transition-colors">
                              {eventConfig.terminology.tier} {tier.order}: {tier.name}
                            </h3>
                            <div className="text-sm text-white/60">{tier.base_points} PTS</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className={`px-2 py-1 rounded text-xs uppercase tracking-wide ${
                            status === 'completed' ? glass.badge.completed : glass.badge.active
                          }`}>
                            {status}
                          </span>
                          <ChevronRight className="text-white/20 group-hover:text-theme transition-colors" />
                        </div>
                      </div>
                    </div>
                  </Link>
                )}
              </motion.div>
            );
            })}
            {tiers.length === 0 && (
              <div className={`p-7 ${glass.card} text-white/50 font-mono`}>
                {eventConfig.ui.dashboard.noTiersText}
              </div>
            )}
          </motion.div>
        </div>

        {/* Your Standing */}
        <div className="space-y-6">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-base md:text-lg font-mono font-semibold text-white flex items-center gap-2">
              <Medal className="text-theme" size={20} />
              {eventConfig.ui.dashboard.standingHeading}
            </h2>
            <Link href="/leaderboard" className="text-sm text-theme hover:text-theme/[0.8] transition-colors">
              {eventConfig.ui.dashboard.fullLeaderboardLink}
            </Link>
          </div>

          <div className={`p-8 ${glass.card} text-center`}>
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-theme/[0.1] border border-theme/[0.3] mb-6">
              <span className="text-3xl font-mono font-bold text-theme">#{myData?.rank ?? '-'}</span>
            </div>
            <div className="text-sm text-white/50 uppercase tracking-wider mb-2">{eventConfig.ui.dashboard.currentRankLabel}</div>
            <div className="text-2xl font-mono font-bold text-white mb-6">{progress?.total_score ?? myData?.total_score ?? 0} PTS</div>
            <div className="text-sm text-white/60 leading-relaxed">
              {eventConfig.ui.dashboard.standingSubtitle}
            </div>
          </div>

          <div className={`p-6 ${glass.card}`}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-white/50">{eventConfig.ui.dashboard.nextTierLabel}</span>
              <span className="text-xs text-theme font-mono">{eventConfig.terminology.tier} {Math.min(unlockedTier + 1, Math.max(tiers.length, 1))}</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-theme rounded-full" style={{ width: `${tiers.length ? Math.min((completedTiers / tiers.length) * 100, 100) : 0}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

