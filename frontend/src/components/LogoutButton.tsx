"use client";

import { useAuth } from "@/src/auth/authContext";

/**
 * Minimal logout control. Renders only when authenticated; delegates to `useAuth().logout`,
 * which clears the cookie via the BFF and redirects to /login. Styled with the design-system
 * tokens so it reads consistently wherever it appears in the shell nav.
 */
export function LogoutButton() {
  const { logout, status } = useAuth();
  if (status !== "authed") return null;
  return (
    <button
      type="button"
      onClick={() => {
        void logout();
      }}
      className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
    >
      Log out
    </button>
  );
}
