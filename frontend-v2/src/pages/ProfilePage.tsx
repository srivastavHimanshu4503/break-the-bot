import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, User as UserIcon, Shield, Trophy } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { glass } from '@/lib/glass';
import { fadeUp } from '@/lib/animations';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import Lanyard from '@/components/Lanyard';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { useBadgeImage } from '@/components/badge/useBadgeImage';
import { useEventConfig } from '@/lib/experience-context';

export function ProfilePage() {
  const eventConfig = useEventConfig();
  const reducedMotion = usePrefersReducedMotion();
  const { user, setAuthenticatedUser } = useAuth();
  const queryClient = useQueryClient();
  const progressQuery = useQuery({ queryKey: ['progress'], queryFn: api.progress, retry: false });
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [message, setMessage] = useState('');
  
  const badges = progressQuery.data?.badges ?? [];
  const { frontUrl, backUrl } = useBadgeImage({
    displayName: user?.displayName || user?.username || eventConfig.branding.playerTitle,
    role: user?.role || 'Agent',
    eventName: eventConfig.story.title.toUpperCase(),
    level: `LEVEL ${progressQuery.data?.current_unlocked_tier || 1}`,
    uid: user?.id ? `BTB-${String(user.id).slice(0, 8)}` : 'BTB-00000000',
    footer: badges.length ? `${badges.length} ${badges.length === 1 ? 'BADGE' : 'BADGES'} EARNED` : 'SECURITY CLEARED',
  });

  const updateName = useMutation({
    mutationFn: () => api.updateDisplayName(displayName.trim()),
    onSuccess: (profile) => {
      setAuthenticatedUser(profile);
      setMessage(eventConfig.ui.profile.identityUpdatedMessage);
      void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (error) => setMessage(error instanceof Error ? error.message : eventConfig.ui.profile.identityUpdateErrorMessage),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setMessage('');
    updateName.mutate();
  };

  if (!user) return null;

  return (
    <div className="w-full space-y-8 pb-12">
      <h1 className="text-2xl font-bold text-white uppercase tracking-widest opacity-80 mb-4">
        {eventConfig.ui.profile.title}
      </h1>

      {/* IDENTITY VERIFICATION TERMINAL */}
      <motion.div 
        variants={fadeUp} 
        initial="hidden" 
        animate="visible"
        className="w-full flex flex-col"
      >
        {/* Terminal Enclosure */}
        <div className={`relative w-full rounded-xl overflow-hidden border border-white/10 ${glass.card} shadow-2xl shadow-theme/5`}>
          
          {/* Background layers (Grid + Glow) */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:32px_32px]"></div>
          <div className="absolute inset-0 bg-gradient-to-br from-theme/10 via-transparent to-purple-600/5 pointer-events-none"></div>

          {/* Environmental Details (Bolts) */}
          <div className="absolute top-4 left-4 w-1.5 h-1.5 rounded-full border border-white/30 bg-white/10 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)] z-20"></div>
          <div className="absolute top-4 right-4 w-1.5 h-1.5 rounded-full border border-white/30 bg-white/10 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)] z-20"></div>
          <div className="absolute bottom-4 left-4 w-1.5 h-1.5 rounded-full border border-white/30 bg-white/10 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)] z-20"></div>
          <div className="absolute bottom-4 right-4 w-1.5 h-1.5 rounded-full border border-white/30 bg-white/10 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)] z-20"></div>

          {/* Security Strip */}
          <div className="absolute top-0 right-12 w-24 h-1 bg-gradient-to-r from-theme to-purple-500 opacity-50 z-20"></div>

          {/* Terminal Header (Inside the enclosure) */}
          <div className="absolute top-6 left-6 z-20 pointer-events-none flex flex-col items-start">
            <div className="flex items-center gap-2 text-white/80 font-mono tracking-widest uppercase text-xs mb-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-theme/50 border border-theme"></div>
              {eventConfig.ui.profile.terminalHeader}
            </div>
            <div className="text-white/40 font-mono tracking-widest uppercase text-[9px] pl-3.5">
              {eventConfig.ui.profile.terminalSubtitle}
            </div>
          </div>

          {/* Hook Assembly */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-6 bg-black/40 border-b border-x border-white/10 rounded-b-xl flex items-center justify-center backdrop-blur-md z-30">
            <div className="w-16 h-1 bg-white/20 rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]"></div>
          </div>

          {/* Scanner Glow Overlay (Subtle) */}
          <div className="absolute bottom-12 left-1/2 -translate-x-1/2 w-3/4 h-32 bg-[radial-gradient(ellipse_at_bottom,rgba(255,255,255,0.03)_0%,transparent_70%)] pointer-events-none z-10"></div>

          {/* 3D Lanyard Container */}
          <div className="relative w-full h-[430px] z-10 flex items-center justify-center group">
            {/* Spotlight that follows cursor (simulated with CSS hover for now) */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.05)_0%,transparent_50%)] pointer-events-none z-20"></div>
            
            {reducedMotion ? (
              // Reduced motion: the badge as a still image instead of the swinging 3D lanyard.
              <img
                src={frontUrl || "/badge-front.svg"}
                alt="Your badge"
                className="h-[380px] w-auto rounded-xl border border-white/10 shadow-2xl"
              />
            ) : (
              <Lanyard 
                position={[0, -0.5, 23]} 
                gravity={[0, -15, 0]} // slightly heavier gravity
                frontImage={frontUrl || "/badge-front.svg"} 
                backImage={backUrl || "/badge-back.svg"} 
                imageFit="cover"
                lanyardWidth={1}
              />
            )}
          </div>

          {/* Minimal Terminal Footer */}
          <div className="relative z-30 w-full bg-[#050505]/90 backdrop-blur-xl border-t border-white/10 px-6 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center w-2 h-2">
                <div className="absolute w-2 h-2 rounded-full bg-green-500"></div>
                <div className="absolute w-2 h-2 rounded-full bg-green-500 animate-ping opacity-75"></div>
              </div>
              <div className="text-[11px] font-mono text-white/70 tracking-widest uppercase">{eventConfig.ui.profile.terminalFooterAuth}</div>
            </div>
            
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-theme shadow-[0_0_5px_currentColor]"></div>
              <div className="text-[10px] font-mono text-theme/80 tracking-widest uppercase">
                {user.status === 'active' ? eventConfig.ui.profile.sessionActive : eventConfig.ui.profile.sessionIdle}
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* BOTTOM PANELS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* Operative Control */}
        <motion.div variants={fadeUp} initial="hidden" animate="visible" className={`p-5 ${glass.card} border-white/5`}>
          <div className="text-xs text-white/50 font-mono tracking-widest uppercase mb-5 flex items-center gap-2">
            <Shield size={14} />
            {eventConfig.ui.profile.controlHeading}
          </div>
          
          <div className="flex items-center gap-5 mb-5">
            <div className="w-14 h-14 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center shadow-inner">
              <UserIcon size={20} className="text-white/40" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-wide">{user.username}</h2>
              <div className="text-white/40 font-mono text-xs mt-1 tracking-widest uppercase">
                Role: <span className="text-theme ml-1">{user.role}</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-[11px] font-mono text-white/40 uppercase tracking-widest mb-2">
                {eventConfig.ui.profile.overrideAliasLabel}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={`w-full px-4 py-2.5 font-mono text-sm bg-black/40 border-white/10 focus:border-theme/50 transition-colors ${glass.input}`}
                placeholder={eventConfig.ui.profile.overrideAliasPlaceholder}
              />
            </div>
            <button 
              type="submit" 
              disabled={updateName.isPending || displayName.trim() === user.displayName}
              className="w-full px-5 py-2.5 bg-theme/10 hover:bg-theme/20 border border-theme/30 text-theme rounded-lg font-mono text-[11px] uppercase tracking-widest transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {updateName.isPending ? eventConfig.ui.profile.updatingIdentityButton : eventConfig.ui.profile.updateIdentityButton}
            </button>
            {message && (
              <div className="text-[11px] text-theme font-mono mt-3 text-center tracking-wide">
                {message}
              </div>
            )}
          </form>
        </motion.div>

        {/* Mission Telemetry */}
        <motion.div variants={fadeUp} initial="hidden" animate="visible" className={`p-5 flex flex-col gap-4 ${glass.card} border-white/5`}>
          <div className="text-xs text-white/50 font-mono tracking-widest uppercase mb-2 flex items-center gap-2">
            <Trophy size={14} />
            {eventConfig.ui.profile.telemetryHeading}
          </div>
          
          <div className="flex-1 p-4 rounded-lg bg-black/40 border border-white/5 flex flex-col justify-center relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-r from-theme/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="text-[11px] text-white/40 font-mono uppercase tracking-widest mb-1.5">{eventConfig.ui.profile.totalPointsLabel}</div>
            <div className="text-4xl font-mono font-bold text-theme tracking-tighter">
              {progressQuery.data?.total_score ?? 0}
            </div>
          </div>

          <div className="flex-1 p-4 rounded-lg bg-black/40 border border-white/5 flex flex-col justify-center relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="text-[11px] text-white/40 font-mono uppercase tracking-widest mb-1.5">{eventConfig.ui.profile.missionsClearedLabel}</div>
            <div className="text-4xl font-mono font-bold text-purple-400 tracking-tighter">
              {Math.max(0, (progressQuery.data?.current_unlocked_tier ?? 1) - 1)}
            </div>
          </div>

          {/* Achievement badges (ADR-0015) */}
          <section aria-labelledby="badges-heading" className="p-4 rounded-lg bg-black/40 border border-white/5">
            <h3 id="badges-heading" className="text-[11px] text-white/40 font-mono uppercase tracking-widest mb-3 flex items-center gap-2">
              <Award size={13} /> {eventConfig.ui.profile.badgesHeading} ({badges.length})
            </h3>
            {badges.length === 0 ? (
              <p className="text-xs text-white/40 font-mono">—</p>
            ) : (
              <ul className="space-y-2">
                {badges.map((badge) => {
                  const text = eventConfig.ui.badges[badge.code];
                  return (
                    <li key={badge.code} className="flex items-start gap-2">
                      <Award size={16} className="text-theme shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="text-sm font-semibold text-white">{text?.name ?? badge.code}</div>
                        {text && <div className="text-xs text-white/50">{text.description}</div>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </motion.div>
      </div>
    </div>
  );
}


