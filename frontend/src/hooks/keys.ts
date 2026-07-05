/** Centralized React Query keys so queries and their invalidations never drift. */
export const queryKeys = {
  event: ["event"] as const,
  progress: ["progress"] as const,
};
