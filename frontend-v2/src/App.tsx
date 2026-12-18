import { MotionConfig } from 'framer-motion';
import React, { useEffect } from 'react';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { useAuth } from '@/lib/auth';
import { AuthProvider } from '@/lib/AuthProvider';
import { Layout } from '@/components/Layout';
import { ToastProvider } from '@/components/ToastProvider';

import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { EventProloguePage } from '@/pages/EventProloguePage';
import { TierPage } from '@/pages/TierPage';
import { LeaderboardPage } from '@/pages/LeaderboardPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminEventsPage } from '@/pages/admin/AdminEventsPage';
import { AdminTiersPage } from '@/pages/admin/AdminTiersPage';
import { AdminHintsPage } from '@/pages/admin/AdminHintsPage';
import { AdminConversationsPage } from '@/pages/admin/AdminConversationsPage';
import { BuriedPage } from '@/pages/BuriedPage';
import { ProtectedRoute } from '@/components/ProtectedRoute';

export function Router() {
  const { user, isLoading } = useAuth();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;
    if (user && (location === '/' || location === '/login')) {
      setLocation(user.role === 'admin' ? '/admin' : '/dashboard');
    } else if (!user && location !== '/login' && location !== '/buried') {
      setLocation('/login');
    }
  }, [user, isLoading, location, setLocation]);

  return (
    <Layout>
      {/*
        Pass the location explicitly. Layout animates page changes with AnimatePresence keyed by
        location, which keeps the exiting wrapper (and this element) on screen during its fade-out.
        With an explicit location, that wrapper keeps rendering the page it was showing. Without
        it, Switch would read the new location there and mount the destination page twice.
      */}
      <Switch location={location}>
        <Route path="/login" component={LoginPage} />
        <Route path="/buried" component={BuriedPage} />
        
        {/* Player Routes */}
        <Route path="/dashboard" component={() => <ProtectedRoute component={DashboardPage} />} />
        <Route path="/events/:id/prologue" component={() => <ProtectedRoute component={EventProloguePage} />} />
        <Route path="/tier/:id" component={() => <ProtectedRoute component={TierPage} />} />
        <Route path="/leaderboard" component={() => <ProtectedRoute component={LeaderboardPage} />} />
        <Route path="/profile" component={() => <ProtectedRoute component={ProfilePage} />} />
        
        {/* Admin Routes */}
        <Route path="/admin" component={() => <ProtectedRoute component={AdminDashboardPage} adminOnly />} />
        <Route path="/admin/users" component={() => <ProtectedRoute component={AdminUsersPage} adminOnly />} />
        <Route path="/admin/events" component={() => <ProtectedRoute component={AdminEventsPage} adminOnly />} />
        <Route path="/admin/tiers" component={() => <ProtectedRoute component={AdminTiersPage} adminOnly />} />
        <Route path="/admin/tiers/:id/hints" component={() => <ProtectedRoute component={AdminHintsPage} adminOnly />} />
        <Route path="/admin/conversations" component={() => <ProtectedRoute component={AdminConversationsPage} adminOnly />} />

        {/* Fallback */}
        <Route>
          <div className="flex h-full items-center justify-center text-white/50 font-mono">
            404 // NOT_FOUND
          </div>
        </Route>
      </Switch>
    </Layout>
  );
}

import { ExperienceProvider } from '@/lib/ExperienceProvider';
import { useEventConfig } from '@/lib/experience-context';
import { getTheme, themeCssVariables } from '@/lib/theme';

/** Applies the live event's accent colour (ADR-0014) to everything below it. */
function ThemedApp() {
  const activeTheme = getTheme(useEventConfig().themeId);

  return (
    <div 
      className="h-full w-full relative"
      style={themeCssVariables(activeTheme) as React.CSSProperties}
    >
      <AuthProvider>
        <ToastProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
        </ToastProvider>
      </AuthProvider>
    </div>
  );
}

function App() {
  return (
    // Framer Motion skips transform and layout animations when the player reduces motion.
    <MotionConfig reducedMotion="user">
      <ExperienceProvider>
        <ThemedApp />
      </ExperienceProvider>
    </MotionConfig>
  );
}

export default App;

