/**
 * Application-wide frontend constants.
 *
 * Centralizes UI timing, chat cooldown pacing, and storage keys
 * so changes propagate cleanly without manual multi-file edits.
 */

export const COOLDOWN_DURATION_SECONDS = 10;
export const COOLDOWN_STORAGE_KEY = "cooldown_end_timestamp";
