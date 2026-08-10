import React, { useEffect } from 'react';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { AuthProvider, useAuth } from '@/lib/auth';
import { Layout } from '@/components/Layout';
import { InteractiveBackground } from '@/components/InteractiveBackground';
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
import { BuriedPage } from '@/pages/BuriedPage';

function ProtectedRoute({ component: Component, adminOnly = false }: { component: React.ComponentType, adminOnly?: boolean }) {
  const { user, isLoading } = useAuth();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      setLocation('/login');
      return;
    }
    if (adminOnly && user.role !== 'admin') {
      setLocation('/dashboard');
      return;
    }
    if (!adminOnly && user.role === 'admin' && location.startsWith('/dashboard')) {
      setLocation('/admin');
      return;
    }
  }, [user, isLoading, adminOnly, location, setLocation]);

  if (isLoading) return <div className="text-center text-white/40 font-mono mt-20">AUTH_CHECK...</div>;
  if (!user) return null;
  if (adminOnly && user.role !== 'admin') return null;

  return <Component />;
}

function Router() {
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
      <Switch>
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

import { eventConfig } from '@/lib/event-config';
import { getTheme } from '@/lib/theme';

function App() {
  const activeTheme = getTheme(eventConfig.themeId);

  return (
    <div 
      className="h-full w-full relative"
      style={{
        '--theme-accent-hsl': activeTheme.accentHsl,
        '--theme-accent-color': activeTheme.accentColor,
      } as React.CSSProperties}
    >
      <AuthProvider>
        <ToastProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <InteractiveBackground />
            <Router />
          </WouterRouter>
        </ToastProvider>
      </AuthProvider>
    </div>
  );
}

export default App;

