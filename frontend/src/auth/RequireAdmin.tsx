"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/src/auth/authContext";
import { LoadingOverlay } from "@/src/components/LoadingOverlay";

/**
 * Client-side guard for the admin area (UX only — the authoritative check is the backend's
 * `require_admin` on every /admin/* API call). Non-admins are redirected to /dashboard,
 * unauthenticated users to /login (middleware also enforces the latter).
 */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const isAdmin = status === "authed" && user?.role === "admin";

  useEffect(() => {
    if (status === "anon") {
      router.replace("/login");
    } else if (status === "authed" && user?.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [status, user, router]);

  if (status === "loading") return <LoadingOverlay label="Loading…" />;
  if (!isAdmin) return <LoadingOverlay label="Redirecting…" />;
  return <>{children}</>;
}
