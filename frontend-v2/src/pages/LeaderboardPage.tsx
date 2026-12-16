import React from 'react';
import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { Trophy, ChevronLeft, Medal } from 'lucide-react';
import { glass } from '@/lib/glass';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { LIVE_REFRESH_INTERVAL_MS } from '@/lib/constants';
import { useEventConfig } from '@/lib/experience-context';

export function LeaderboardPage() {
  const eventConfig = useEventConfig();
  // Standings change whenever anyone solves a tier, so refresh while the page is open.
  const leaderboardQuery = useQuery({
    queryKey: ['leaderboard'],
    queryFn: api.leaderboard,
    refetchInterval: LIVE_REFRESH_INTERVAL_MS,
  });
  const leaderboard = leaderboardQuery.data;
  const myData = leaderboard?.me;

  if (leaderboardQuery.isLoading) {
    return <div className="text-center text-white/40 font-mono mt-20">{eventConfig.ui.leaderboard.loadingText}</div>;
  }

  return (
    <div className="w-full space-y-12">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors mb-2 text-sm">
            <ChevronLeft size={16} /> {eventConfig.terminology.dashboard}
          </Link>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Trophy className="text-yellow-400" />
            {eventConfig.ui.leaderboard.title}
          </h1>
        </div>
        <div className={`px-4 py-2 rounded-lg font-mono text-sm hidden sm:block ${glass.card}`}>
          {leaderboard?.event.name ?? 'No live event'}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-6">
        <motion.div variants={fadeUp} initial="hidden" animate="visible" className={`p-6 ${glass.card} flex items-center justify-between`}>
          <div>
            <div className="text-sm font-medium text-white/50 uppercase tracking-wider mb-1">{eventConfig.ui.leaderboard.rankLabel}</div>
            <div className="text-3xl font-mono font-bold text-white flex items-center gap-2">
              #{myData?.rank || '-'}
            </div>
          </div>
          <Medal className="text-theme opacity-50" size={48} />
        </motion.div>

        <motion.div variants={fadeUp} initial="hidden" animate="visible" className={`p-6 ${glass.card} flex items-center justify-between`}>
          <div>
            <div className="text-sm font-medium text-white/50 uppercase tracking-wider mb-1">{eventConfig.ui.leaderboard.totalPointsLabel}</div>
            <div className="text-3xl font-mono font-bold text-theme">{myData?.total_score || 0}</div>
          </div>
          <Trophy className="text-purple-400 opacity-50" size={48} />
        </motion.div>
      </div>

      <motion.div 
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className={`${glass.card} overflow-hidden`}
      >
        <div className="grid grid-cols-12 gap-4 p-4 border-b border-white/10 bg-white/5 font-mono text-sm font-semibold text-white/50 uppercase tracking-wider">
          <div className="col-span-2 text-center">{eventConfig.ui.leaderboard.rankColumn}</div>
          <div className="col-span-7">{eventConfig.ui.leaderboard.operativeColumn}</div>
          <div className="col-span-3 text-right pr-4">{eventConfig.ui.leaderboard.scoreColumn}</div>
        </div>

        <div className="divide-y divide-white/5">
            {(leaderboard?.entries ?? []).map((player, idx) => (
            <motion.div 
              key={player.user_id}
              variants={fadeUp}
              className={`grid grid-cols-12 gap-4 p-4 items-center transition-colors ${
                player.is_me 
                  ? 'bg-theme/10 border-l-2 border-theme relative' 
                  : 'hover:bg-white/[0.02]'
              }`}
            >
              {player.is_me && (
                <div className="absolute inset-0 bg-gradient-to-r from-theme/10 to-transparent pointer-events-none" />
              )}
              
              <div className={`col-span-2 text-center font-mono text-xl font-bold ${
                idx === 0 ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]' : 
                idx === 1 ? 'text-gray-300' : 
                idx === 2 ? 'text-amber-600' : 'text-white/40'
              }`}>
                {idx === 0 && <Trophy size={16} className="inline-block mr-1 -mt-1" />}
                #{player.rank}
              </div>
              
              <div className="col-span-7 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center font-bold text-sm text-white/60">
                  {player.display_name.substring(0, 2).toUpperCase()}
                </div>
                <span className={`font-medium text-lg ${player.is_me ? 'text-theme' : 'text-white/90'}`}>
                  {player.display_name}
                </span>
              </div>
              
              <div className="col-span-3 text-right pr-4 font-mono font-bold text-white/80">
                {player.total_score}
              </div>
            </motion.div>
          ))}
          {(leaderboard?.entries.length ?? 0) === 0 && (
            <div className="p-8 text-center text-white/40 font-mono">{eventConfig.ui.leaderboard.noEntriesText}</div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

