"use client";

import { useAuth } from "@/src/auth/authContext";
import { Button } from "@/src/components/ui/Button";

/**
 * Minimal logout control. Renders only when authenticated; delegates to `useAuth().logout`,
 * which clears the cookie via the BFF and redirects to /login. Uses the shared Button primitive
 * so it reads consistently wherever it appears in the shell nav.
 */
export function LogoutButton() {
  const { logout, status } = useAuth();
  if (status !== "authed") return null;
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void logout()}>
      Log out
    </Button>
  );
}
