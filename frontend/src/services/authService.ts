/**
 * Auth service — the typed boundary to the BFF auth handlers.
 *
 * Hooks/context call these functions; they never touch `fetch` or route paths directly. All
 * calls go through the shared `authApi` client (same-origin, cookie-credentialed).
 */

import { authApi } from "@/src/lib/apiFetch";
import type { AuthUser, UserProfile } from "@/src/types/api";

export const authService = {
  /** POST /api/login → sets the httpOnly cookie server-side; returns the user. */
  login: (username: string, password: string): Promise<AuthUser> =>
    authApi.post<{ user: AuthUser }>("/login", { username, password }).then((r) => r.user),

  /** POST /api/logout → clears the cookie. */
  logout: (): Promise<void> => authApi.post<void>("/logout"),

  /** GET /api/me → the current user's profile, or throws ApiError(401) if unauthenticated. */
  me: (): Promise<UserProfile> => authApi.get<UserProfile>("/me"),
};
