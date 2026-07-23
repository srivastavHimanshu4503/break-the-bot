import React from 'react';
import { motion } from 'framer-motion';
import { Users, Calendar, Activity, Zap, Plus, ChevronRight, Trophy } from 'lucide-react';
import { Link } from 'wouter';
import { glass } from '@/lib/glass';
import { fadeUp, staggerContainer } from '@/lib/animations';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function AdminDashboardPage() {
  const usersQuery = useQuery({ queryKey: ['adminUsers'], queryFn: api.adminUsers });
  const eventsQuery = useQuery({ queryKey: ['adminEvents'], queryFn: api.adminEvents });
  const leaderboardQuery = useQuery({ queryKey: ['adminLeaderboard'], queryFn: api.adminLeaderboard });
  const events = eventsQuery.data ?? [];
  const users = usersQuery.data ?? [];
  const activeEvents = events.filter(e => e.status === 'live').length;

  return (
    <div className="space-y-12">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl md:text-4xl font-bold text-white flex items-center gap-3">
          <Activity className="text-cyan-400" />
          Admin Mission Control
        </h1>
      </div>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 md:grid-cols-4 gap-6"
      >
        {[
          { label: 'Total Users', value: users.length, icon: Users, color: 'text-purple-400' },
          { label: 'Total Events', value: events.length, icon: Calendar, color: 'text-blue-400' },
          { label: 'Active Events', value: activeEvents, icon: Activity, color: 'text-green-400' },
          { label: 'Leaderboard Rows', value: leaderboardQuery.data?.entries.length ?? 0, icon: Zap, color: 'text-yellow-400' }
        ].map((stat, i) => (
          <motion.div key={i} variants={fadeUp} className={`p-6 ${glass.card}`}>
            <div className="flex items-start justify-between mb-4">
              <stat.icon className={`${stat.color} opacity-80`} size={24} />
            </div>
            <div className="text-3xl font-mono font-bold text-white mb-1">
              {stat.value}
            </div>
            <div className="text-sm font-medium text-white/50 uppercase tracking-wider">
              {stat.label}
            </div>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-mono font-semibold text-white">RECENT EVENTS</h2>
            <Link href="/admin/events" className="text-sm text-cyan-400 hover:text-cyan-300">View All</Link>
          </div>

          <div className="space-y-4">
            {events.slice(0, 5).map(event => (
              <motion.div key={event.id} variants={fadeUp} initial="hidden" animate="visible" className={`p-5 ${glass.card} flex items-center justify-between`}>
                <div>
                  <h3 className="font-semibold text-white mb-1">{event.name}</h3>
                  <div className="text-sm text-white/50">{event.starts_at ? `Starts ${new Date(event.starts_at).toLocaleString()}` : 'Start not scheduled'}</div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`px-2 py-1 rounded text-xs uppercase tracking-wide ${
                    event.status === 'live' ? glass.badge.live :
                    event.status === 'draft' ? glass.badge.draft : glass.badge.upcoming
                  }`}>
                    {event.status}
                  </span>
                  <Link href={`/admin/events`} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                    <ChevronRight className="text-white/40" size={20} />
                  </Link>
                </div>
              </motion.div>
            ))}
            {events.length === 0 && (
              <div className={`p-5 ${glass.card} text-white/40 font-mono`}>NO_EVENTS_FOUND</div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <h2 className="text-xl font-mono font-semibold text-white mb-4">QUICK ACTIONS</h2>
          <div className="space-y-4">
            <Link href="/admin/events">
              <div className={`p-5 ${glass.card} ${glass.cardHover} cursor-pointer flex items-center gap-3`}>
                <div className="w-10 h-10 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                  <Plus size={20} />
                </div>
                <div>
                  <div className="font-semibold text-white">Create Event</div>
                  <div className="text-sm text-white/50">Launch a new CTF</div>
                </div>
              </div>
            </Link>
            <Link href="/admin/users">
              <div className={`p-5 ${glass.card} ${glass.cardHover} cursor-pointer flex items-center gap-3`}>
                <div className="w-10 h-10 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center">
                  <Users size={20} />
                </div>
                <div>
                  <div className="font-semibold text-white">Manage Users</div>
                  <div className="text-sm text-white/50">Add or edit participants</div>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Full Leaderboard */}
      <div className="space-y-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-mono font-semibold text-white flex items-center gap-2">
            <Trophy className="text-yellow-400" size={20} />
            GLOBAL LEADERBOARD
          </h2>
          <Link href="/leaderboard" className="text-sm text-cyan-400 hover:text-cyan-300">View Public Page</Link>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className={`${glass.card} overflow-hidden`}
        >
          <div className="grid grid-cols-12 gap-4 p-5 border-b border-white/10 bg-white/5 font-mono text-sm font-semibold text-white/50 uppercase tracking-wider">
            <div className="col-span-2 text-center">Rank</div>
            <div className="col-span-7">Operative</div>
            <div className="col-span-3 text-right pr-4">Score</div>
          </div>

          <div className="divide-y divide-white/5">
            {(leaderboardQuery.data?.entries ?? []).map((player, idx) => (
              <motion.div
                key={player.user_id}
                variants={fadeUp}
                className={`grid grid-cols-12 gap-4 p-4 items-center transition-colors ${
                  player.is_me
                    ? 'bg-cyan-500/10 border-l-2 border-cyan-500 relative'
                    : 'hover:bg-white/[0.02]'
                }`}
              >
                {player.is_me && (
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 to-transparent pointer-events-none" />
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
                  <span className={`font-medium text-lg ${player.is_me ? 'text-cyan-400' : 'text-white/90'}`}>
                    {player.display_name}
                  </span>
                </div>

                <div className="col-span-3 text-right pr-4 font-mono font-bold text-white/80">
                  {player.total_score}
                </div>
              </motion.div>
            ))}
            {(leaderboardQuery.data?.entries.length ?? 0) === 0 && (
              <div className="p-8 text-center text-white/40 font-mono">NO_LEADERBOARD_DATA</div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
