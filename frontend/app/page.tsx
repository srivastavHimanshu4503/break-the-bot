"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/src/auth/authContext";
import { LoadingOverlay } from "@/src/components/LoadingOverlay";

/**
 * Root route. Routes the authenticated user by role (admin → /admin, participant →
 * /dashboard). Middleware already sends unauthenticated users to /login before this renders;
 * the `anon` branch is a defensive fallback.
 */
export default function Home() {
  const { status, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "authed") {
      router.replace(user?.role === "admin" ? "/admin" : "/dashboard");
    } else if (status === "anon") {
      router.replace("/login");
    }
  }, [status, user, router]);

  return <LoadingOverlay label="Loading…" />;
}
