"use client";

/**
 * Authentication context — the one piece of global client state (ADR-0010).
 *
 * It bootstraps the session via GET /api/me (React Query owns the request/cache), exposes the
 * current user and a coarse status, and provides `login`/`logout` backed by mutations. If the
 * session is missing/expired on a protected page, it sends the user to /login. Components read
 * this via `useAuth()` and never call the auth service or `fetch` directly.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect } from "react";

import { ApiError } from "@/src/lib/apiFetch";
import { authService } from "@/src/services/authService";
import type { AuthUser, UserProfile } from "@/src/types/api";

type AuthStatus = "loading" | "authed" | "anon";

interface AuthContextValue {
  user: UserProfile | null;
  status: AuthStatus;
  // Returns the authenticated user so callers (the login page) can route by role.
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const ME_KEY = ["auth", "me"] as const;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  const meQuery = useQuery({
    queryKey: ME_KEY,
    queryFn: authService.me,
    retry: false, // a 401 is a definitive "not logged in", not a transient error
    staleTime: 60_000,
  });

  // Expired/invalid session on a protected page → bounce to login (middleware handles the
  // no-cookie case; this covers a present-but-expired cookie that /api/me just cleared).
  useEffect(() => {
    const is401 = meQuery.error instanceof ApiError && meQuery.error.status === 401;
    if (meQuery.isError && is401 && pathname !== "/login") {
      router.replace("/login");
    }
  }, [meQuery.isError, meQuery.error, pathname, router]);

  const loginMutation = useMutation({
    mutationFn: (vars: { username: string; password: string }) =>
      authService.login(vars.username, vars.password),
    onSuccess: async () => {
      // Cookie is now set; refetch the authoritative profile.
      await queryClient.invalidateQueries({ queryKey: ME_KEY });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      queryClient.setQueryData(ME_KEY, null);
      queryClient.clear();
      router.replace("/login");
    },
  });

  const user = (meQuery.data ?? null) as UserProfile | null;
  const status: AuthStatus = meQuery.isPending ? "loading" : user ? "authed" : "anon";

  const value: AuthContextValue = {
    user,
    status,
    login: async (username, password) => {
      return await loginMutation.mutateAsync({ username, password });
    },
    logout: async () => {
      await logoutMutation.mutateAsync();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
