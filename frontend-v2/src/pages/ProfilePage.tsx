import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User as UserIcon, Shield, Trophy } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { glass } from '@/lib/glass';
import { fadeUp } from '@/lib/animations';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import Lanyard from '@/components/Lanyard';

export function ProfilePage() {
  const { user, setAuthenticatedUser } = useAuth();
  const queryClient = useQueryClient();
  const progressQuery = useQuery({ queryKey: ['progress'], queryFn: api.progress, retry: false });
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [message, setMessage] = useState('');
  const updateName = useMutation({
    mutationFn: () => api.updateDisplayName(displayName.trim()),
    onSuccess: (profile) => {
      setAuthenticatedUser(profile);
      setMessage('Profile updated.');
      void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (error) => setMessage(error instanceof Error ? error.message : 'Unable to update profile.'),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setMessage('');
    updateName.mutate();
  };

  if (!user) return null;

  return (
    <div className="max-w-3xl mx-auto space-y-12">
      <h1 className="text-3xl font-bold text-white mb-8">Operative Profile</h1>

      <div className="flex flex-col md:flex-row gap-6 items-start mb-6">
        {/* Lanyard container */}
        <div className="w-full md:w-1/3 h-[400px] md:h-[500px] relative">
          <Lanyard 
            position={[0, 0, 20]} 
            gravity={[0, -12, 0]} 
            frontImage="/badge-front.svg" 
            backImage="/badge-back.svg" 
            imageFit="cover"
            lanyardWidth={1}
          />
        </div>

        <motion.div variants={fadeUp} initial="hidden" animate="visible" className="w-full md:w-2/3 space-y-6">
          <div className={`p-8 ${glass.card}`}>
            <div className="flex items-start gap-6 mb-8">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-theme to-purple-600 p-1">
                <div className="w-full h-full bg-[#0a0a0f] rounded-full flex items-center justify-center">
                  <UserIcon size={40} className="text-white/50" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-2xl font-bold text-white">{user.username}</h2>
                  <span className={`px-2 py-0.5 rounded text-xs uppercase tracking-wide ${glass.badge.active}`}>
                    Active
                  </span>
                </div>
                <div className="text-white/50 font-mono text-sm">
                  Role: <span className="text-theme">{user.role}</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white/60 mb-2">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={`w-full px-4 py-2 max-w-md ${glass.input}`}
                />
              </div>
              <button 
                type="submit" 
                disabled={updateName.isPending || displayName.trim() === user.displayName}
                className="px-6 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-lg font-medium transition-all disabled:opacity-50"
              >
                {updateName.isPending ? 'Saving...' : 'Update Profile'}
              </button>
              {message && <div className="text-sm text-white/50 font-mono">{message}</div>}
            </form>
          </div>
        </motion.div>
      </div>

      <motion.div variants={fadeUp} initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className={`p-6 ${glass.card}`}>
          <div className="flex items-center gap-3 mb-4">
            <Shield className="text-purple-400" />
            <h3 className="font-semibold text-white">Clearance</h3>
          </div>
          <div className="font-mono text-sm text-white/70 space-y-2">
            <div className="flex justify-between border-b border-white/5 pb-2">
              <span>Status</span>
              <span className="text-green-400">{user.status ?? 'active'}</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-2">
              <span>Event Access</span>
              <span className="text-white">All</span>
            </div>
          </div>
        </div>

        <div className={`p-6 ${glass.card}`}>
          <div className="flex items-center gap-3 mb-4">
            <Trophy className="text-theme" />
            <h3 className="font-semibold text-white">Lifetime XP</h3>
          </div>
          <div className="text-3xl font-mono font-bold text-theme">
            {progressQuery.data?.total_score ?? 0}
          </div>
        </div>

        <div className={`p-6 ${glass.card}`}>
          <div className="flex items-center gap-3 mb-4">
            <Trophy className="text-theme" />
            <h3 className="font-semibold text-white">Missions Cleared</h3>
          </div>
          <div className="text-3xl font-mono font-bold text-white">
            {Math.max(0, (progressQuery.data?.current_unlocked_tier ?? 1) - 1)}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
