import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { Link, useLocation } from 'wouter';
import { glass } from '@/lib/glass';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X, LogOut, ChevronDown } from 'lucide-react';
import { themeIcon } from '@/lib/theme-icon';
import inmobiLogo from "@assets/InMobi_Glance_Color_1784574486365.png";
import { eventConfig } from '@/lib/event-config';
import { getTheme } from '@/lib/theme';
import { useEscapeKey } from '@/hooks/useEscapeKey';

interface LayoutProps {
  children: React.ReactNode;
}

function UserDropdown({ displayName, role, onLogout }: { displayName: string; role: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  useEscapeKey(open, () => setOpen(false));

  // Close on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  return (
    // Use inline-block wrapper with fixed height so dropdown doesn't shift siblings
    <div ref={wrapperRef} className="relative inline-block">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-full bg-white/5 border border-theme/[0.25] hover:border-theme/[0.5] hover:bg-theme/[0.08] transition-all text-sm whitespace-nowrap"
      >
        <div className="w-6 h-6 rounded-full bg-theme/20 border border-theme/[0.4] flex items-center justify-center text-[11px] font-bold text-white uppercase shrink-0">
          {displayName.slice(0, 1)}
        </div>
        <span className="text-white/80 font-medium max-w-[80px] truncate">{displayName}</span>
        <span className="text-[10px] uppercase tracking-wider font-semibold text-theme shrink-0">
          {role}
        </span>
        <ChevronDown size={13} className={`text-white/40 transition-transform duration-200 shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.13 }}
            // absolute so it floats without pushing anything
            className="absolute right-0 top-[calc(100%+8px)] w-40 py-1 bg-[#0e0c18] border border-theme/[0.25] rounded-xl shadow-[0_16px_48px_rgba(0,0,0,0.6)] z-[100]"
          >
            <button
              onClick={() => { setOpen(false); onLogout(); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400/90 hover:text-red-300 hover:bg-white/5 transition-colors rounded-lg"
            >
              <LogOut size={14} />
              Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// The theme is fixed at build time (experience pack), so its icon is resolved once here.
const EventIcon = themeIcon(getTheme(eventConfig.themeId));

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();
  const [location] = useLocation();
  // The menu belongs to the page it was opened on, so navigating away closes it (no effect).
  const [menuOpenAt, setMenuOpenAt] = useState<string | null>(null);
  const isMobileMenuOpen = menuOpenAt === location;
  const setIsMobileMenuOpen = (next: boolean | ((open: boolean) => boolean)) => {
    const open = typeof next === 'function' ? next(isMobileMenuOpen) : next;
    setMenuOpenAt(open ? location : null);
  };
  useEscapeKey(isMobileMenuOpen, () => setMenuOpenAt(null));

  // No header when unauthenticated — handled separately in LoginPage
  if (!user) return <>{children}</>;

  const isAdmin = user.role === 'admin';

  const navLinks = isAdmin
    ? [
        { label: 'Overview', path: '/admin' },
        { label: 'Users', path: '/admin/users' },
        { label: 'Events', path: '/admin/events' },
        { label: 'Tiers', path: '/admin/tiers' },
      ]
    : [
        { label: eventConfig.terminology.dashboard, path: '/dashboard' },
        { label: eventConfig.terminology.leaderboard, path: '/leaderboard' },
        { label: eventConfig.terminology.profile, path: '/profile' },
      ];

  const isActive = (path: string) =>
    location === path ||
    (path !== '/admin' && path.startsWith('/admin') && location.startsWith(path));

  return (
    <div className="min-h-[100dvh] flex flex-col relative z-0">
      {/* ── Header ── */}
      <motion.header
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed top-0 left-0 right-0 z-50 ${glass.nav}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 md:h-[68px] flex items-center">

          {/* LEFT — Organization logo */}
          <Link href={isAdmin ? '/admin' : '/dashboard'} className="shrink-0 flex items-center group">
            <img
              src={inmobiLogo}
              alt={eventConfig.branding.organizationName}
              className="h-7 md:h-8 object-contain transition-opacity group-hover:opacity-75"
            />
          </Link>

          {/* CENTRE — nav links (desktop) */}
          <nav className="hidden md:flex flex-1 items-center justify-center gap-0.5 text-sm font-medium">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                href={link.path}
                className={`px-4 py-2 rounded-lg transition-all ${
                  isActive(link.path)
                    ? 'text-theme bg-theme/[0.12]'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* RIGHT — Event logo + user dropdown (desktop) */}
          <div className="hidden md:flex items-center gap-4 shrink-0 ml-auto">
            <UserDropdown displayName={user.displayName} role={user.role} onLogout={logout} />
            <Link href={isAdmin ? '/admin' : '/dashboard'} className="flex items-center gap-2 bg-theme/10 text-theme border border-theme/20 px-3 py-1.5 rounded-lg hover:bg-theme/20 transition-all font-semibold">
              <EventIcon size={18} />
              <span className="text-sm">{eventConfig.story.title}</span>
            </Link>
          </div>

          {/* RIGHT — mobile: event name/icon + hamburger */}
          <div className="md:hidden ml-auto flex items-center gap-3">
            <div className="flex items-center gap-2 text-theme font-bold bg-theme/10 px-2 py-1 rounded-md border border-theme/20">
               <EventIcon size={16} />
            </div>
            <button
              onClick={() => setIsMobileMenuOpen(v => !v)}
              className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/5 transition-all"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </motion.header>

      {/* ── Mobile slide-in panel ── */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.nav
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
              className="fixed right-0 top-0 bottom-0 z-50 w-72 bg-[#080810]/95 backdrop-blur-2xl border-l border-theme/[0.2] flex flex-col md:hidden"
            >
              {/* panel header */}
              <div className="flex items-center justify-between p-5 border-b border-theme/[0.15]">
                <img src={inmobiLogo} alt={eventConfig.branding.organizationName} className="h-6 object-contain" />
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-theme font-bold">
                    <EventIcon size={20} />
                  </div>
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/5 transition-all"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* user badge */}
              <div className="mx-5 mt-5 mb-3 flex items-center gap-3 px-4 py-3 rounded-xl bg-theme/[0.08] border border-theme/[0.2]">
                <div className="w-9 h-9 rounded-full bg-theme/20 border border-theme/[0.3] flex items-center justify-center text-sm font-bold text-white uppercase">
                  {user.displayName.slice(0, 1)}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">{user.displayName}</div>
                  <div className="text-[10px] uppercase tracking-wide font-medium text-theme">{user.role}</div>
                </div>
              </div>

              {/* nav links */}
              <div className="flex-1 overflow-y-auto px-5 space-y-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    href={link.path}
                    className={`flex items-center px-4 py-3 rounded-xl text-base font-medium transition-all ${
                      isActive(link.path)
                        ? 'text-theme bg-theme/[0.12] border border-theme/[0.25]'
                        : 'text-white/70 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>

              {/* sign out */}
              <div className="p-5 border-t border-theme/[0.15]">
                <button
                  onClick={() => { setIsMobileMenuOpen(false); logout(); }}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm font-medium text-red-400 hover:bg-red-500/15 transition-all"
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      {/* ── Page content ── */}
      <main className="flex-1 pt-20 md:pt-[76px] pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full relative z-10 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={location}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.26 } }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.16 } }}
            className="flex-1 flex flex-col"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
