import { useEffect, useState, type ReactNode } from 'react';

import { api, clearToken, getToken, type UserProfile } from '@/lib/api';
import { AuthContext, normalizeUser, type User } from '@/lib/auth';

/**
 * Restores the session from the stored token on load and exposes login, logout, and
 * refresh through `useAuth()` (see `@/lib/auth`).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // With no stored token there is nothing to restore, so loading is already done.
  const [isLoading, setIsLoading] = useState(() => getToken() !== null);

  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;

    async function bootstrap() {
      try {
        const profile = await api.me();
        if (!cancelled) setUser(normalizeUser(profile));
      } catch {
        clearToken();
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const setAuthenticatedUser = (profile: UserProfile) => {
    setUser(normalizeUser(profile));
  };

  const login = async (username: string, password: string) => {
    const authUser = await api.login(username, password);
    const profile = await api.me().catch<UserProfile>(() => ({
      ...authUser,
      status: 'active',
    }));
    const newUser = normalizeUser(profile);
    setUser(newUser);
    return newUser;
  };

  const refreshUser = async () => {
    const profile = await api.me();
    setUser(normalizeUser(profile));
  };

  const logout = () => {
    setUser(null);
    clearToken();
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refreshUser, setAuthenticatedUser }}>
      {children}
    </AuthContext.Provider>
  );
}
