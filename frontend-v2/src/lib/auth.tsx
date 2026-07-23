import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api, clearToken, getToken, type Role, type UserProfile } from '@/lib/api';

export type UserRole = Role;

export interface User {
  id: string;
  username: string;
  role: UserRole;
  displayName: string;
  status?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setAuthenticatedUser: (profile: UserProfile) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeUser(profile: UserProfile): User {
  return {
    id: profile.id,
    username: profile.username,
    role: profile.role,
    displayName: profile.display_name,
    status: profile.status,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      if (!getToken()) {
        setIsLoading(false);
        return;
      }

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

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
