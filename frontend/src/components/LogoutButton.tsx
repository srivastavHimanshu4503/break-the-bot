"use client";

import { useAuth } from "@/src/auth/authContext";

/**
 * Minimal logout control. Renders only when authenticated; delegates to `useAuth().logout`,
 * which clears the cookie via the BFF and redirects to /login. (A styled shared Button
 * component arrives with the UI kit in a later phase.)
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
      className="rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
    >
      Log out
    </button>
  );
}
