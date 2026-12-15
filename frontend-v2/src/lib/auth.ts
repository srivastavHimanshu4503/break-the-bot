/**
 * Auth state shared across the app: the user type, the context, and the `useAuth` hook.
 * The provider component lives in `AuthProvider.tsx` (a file that exports only components,
 * which keeps React fast refresh working).
 */
import { createContext, useContext } from 'react';

import type { Role, UserProfile } from '@/lib/api';

export type UserRole = Role;

export interface User {
  id: string;
  username: string;
  role: UserRole;
  displayName: string;
  status?: string;
}

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setAuthenticatedUser: (profile: UserProfile) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function normalizeUser(profile: UserProfile): User {
  return {
    id: profile.id,
    username: profile.username,
    role: profile.role,
    displayName: profile.display_name,
    status: profile.status,
  };
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
