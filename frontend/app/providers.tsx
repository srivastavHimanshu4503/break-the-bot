"use client";

/**
 * Client-side providers mounted once at the root.
 *
 * React Query is our single source of server state (caching, loading/error, refetch/
 * invalidation, polling). The QueryClient is created lazily in state so it is stable across
 * re-renders but not shared between requests. Feature-specific providers (e.g. auth) are added
 * in later phases.
 */

import { QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

import { AuthProvider } from "@/src/auth/authContext";
import { ToastProvider } from "@/src/components/ToastProvider";
import { createQueryClient } from "@/src/lib/queryClient";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>{children}</ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
