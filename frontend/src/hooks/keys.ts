/** Centralized React Query keys so queries and their invalidations never drift. */
export const queryKeys = {
  event: ["event"] as const,
  progress: ["progress"] as const,
  tiers: ["tiers"] as const,
  // Prefix ["tier"]; a specific detail is ["tier", order]. Invalidating ["tier"] matches all.
  tierRoot: ["tier"] as const,
  tier: (order: number) => ["tier", order] as const,
  leaderboard: ["leaderboard"] as const,
};
