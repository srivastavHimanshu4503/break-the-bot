/**
 * Application-wide frontend constants.
 *
 * Centralizes UI timing, chat cooldown pacing, and storage keys
 * so changes propagate cleanly without manual multi-file edits.
 */

export const COOLDOWN_DURATION_SECONDS = 10;
export const COOLDOWN_STORAGE_KEY = 'cooldown_end_timestamp';

/**
 * How often live views refetch from the API (leaderboard standings, the event briefing).
 * Polling keeps the stack Redis-free (ADR-0009): at the target 20-200 players, one cheap
 * aggregate query per player every 15 s is well within PostgreSQL's comfort zone. React
 * Query pauses polling while the browser tab is hidden.
 */
export const LIVE_REFRESH_INTERVAL_MS = 15_000;
