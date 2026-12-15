import React, { useEffect } from 'react';
import { useLocation } from 'wouter';

import { useAuth } from '@/lib/auth';

/**
 * Route guard for authenticated pages.
 *
 * - While the session is being restored, shows a placeholder.
 * - Signed-out users are sent to /login.
 * - Non-admins on an admin-only route are sent to /dashboard.
 * - Admins opening the participant dashboard are sent to /admin.
 *
 * This is a UX guard only; the backend enforces every permission.
 */
export function ProtectedRoute({
  component: Component,
  adminOnly = false,
}: {
  component: React.ComponentType;
  adminOnly?: boolean;
}) {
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
