import { QueryClient } from "@tanstack/react-query";

/**
 * Factory for the app's React Query client.
 *
 * Conservative defaults for an MVP: a short stale time (data is fresh enough for a few seconds),
 * one retry for transient read failures, and no refetch-on-focus (the leaderboard opts into
 * explicit polling instead). Mutations never auto-retry — they are user-initiated.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
