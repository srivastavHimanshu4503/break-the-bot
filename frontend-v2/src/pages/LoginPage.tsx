import React, { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { glass } from '@/lib/glass';
import { scaleIn } from '@/lib/animations';
import inmobiLogo from "@assets/InMobi_Glance_Color_1784574486365.png";
import { eventConfig } from '@/lib/event-config';
import { getTheme } from '@/lib/theme';
import { themeIcon } from '@/lib/theme-icon';

// The theme is fixed at build time (experience pack), so its icon is resolved once here.
const EventIcon = themeIcon(getTheme(eventConfig.themeId));

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const [, setLocation] = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setIsSubmitting(true);
    setError('');

    try {
      const user = await login(username.trim(), password);
      setLocation(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* ── Logo-only header ── */}
      <header className="w-full flex items-center justify-between px-6 sm:px-10 py-4 border-b border-theme/[0.15]">
        <img src={inmobiLogo} alt={eventConfig.branding.organizationName} className="h-7 object-contain" />
        <div className="flex items-center gap-2 text-theme font-bold bg-theme/10 px-3 py-1.5 rounded-lg border border-theme/20">
          <EventIcon size={20} />
          <span className="text-sm sm:text-base hidden sm:inline">{eventConfig.story.title}</span>
        </div>
      </header>

      {/* ── Centred sign-in card ── */}
      <div className="flex-1 flex items-center justify-center p-6">
        <motion.div
          variants={scaleIn}
          initial="hidden"
          animate="visible"
          className={`w-full max-w-sm p-10 ${glass.card}`}
        >
          <h2 className="text-2xl font-bold text-white mb-1 tracking-tight">{eventConfig.ui.login.welcomeTitle}</h2>
          <p className="text-sm text-white/50 mb-10">{eventConfig.ui.login.welcomeSubtitle}</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-mono font-medium text-white/50 mb-2 uppercase tracking-wider">
                {eventConfig.ui.login.usernameLabel}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={`w-full px-4 py-3 outline-none ${glass.input}`}
                placeholder={eventConfig.ui.login.usernamePlaceholder}
                autoFocus
                autoComplete="username"
              />
            </div>

            <div>
              <label className="block text-xs font-mono font-medium text-white/50 mb-2 uppercase tracking-wider">
                {eventConfig.ui.login.passwordLabel}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full px-4 py-3 outline-none ${glass.input}`}
                placeholder={eventConfig.ui.login.passwordPlaceholder}
                autoComplete="current-password"
              />
            </div>

              <button
              type="submit"
              disabled={isSubmitting || !username.trim() || !password}
              className="w-full py-4 rounded-xl font-mono font-bold tracking-widest text-white disabled:opacity-50 transition-all duration-300 active:scale-95 relative overflow-hidden group mt-2"
            >
              <span className="absolute inset-0 bg-theme opacity-90 group-hover:opacity-100 transition-all duration-300" />
              <span className="relative flex items-center justify-center gap-2">
                {isSubmitting
                  ? <><span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> {eventConfig.ui.login.submittingButton}</>
                  : eventConfig.ui.login.submitButton
                }
              </span>
            </button>

            {error && (
              <p className="text-xs text-red-300 font-mono text-center pt-1">
                {error}
              </p>
            )}
          </form>
        </motion.div>
      </div>
    </div>
  );
}

