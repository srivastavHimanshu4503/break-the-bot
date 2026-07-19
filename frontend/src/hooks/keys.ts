/** Centralized React Query keys so queries and their invalidations never drift. */
export const queryKeys = {
  event: ["event"] as const,
  progress: ["progress"] as const,
  tiers: ["tiers"] as const,
  // Prefix ["tier"]; a specific detail is ["tier", order]. Invalidating ["tier"] matches all.
  tierRoot: ["tier"] as const,
  tier: (order: number) => ["tier", order] as const,
  leaderboard: ["leaderboard"] as const,
  profile: ["profile"] as const,
  // Mirrors the AuthContext bootstrap key so a display-name change refreshes the app-wide user.
  authMe: ["auth", "me"] as const,
  adminUsers: ["admin", "users"] as const,
  adminEvents: ["admin", "events"] as const,
  adminLeaderboard: ["admin", "leaderboard"] as const,
  adminEventSummary: (eventId: string) => ["admin", "events", eventId, "summary"] as const,
};
