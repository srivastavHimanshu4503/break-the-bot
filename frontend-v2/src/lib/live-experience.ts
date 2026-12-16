/**
 * Fetching and caching the live event's experience pack (ADR-0014).
 *
 * The last response is kept in localStorage, so a returning player sees the right pack at
 * once while it is refreshed. Images themselves are cached by the browser (immutable URLs).
 */

import { ApiError, api, type PublicExperience } from '@/lib/api';

export const EXPERIENCE_STORAGE_KEY = 'btb_live_experience';

/** The cached live experience: a value, null (no live event), or undefined (never fetched). */
export function readCachedExperience(): PublicExperience | null | undefined {
  try {
    const raw = localStorage.getItem(EXPERIENCE_STORAGE_KEY);
    return raw === null ? undefined : (JSON.parse(raw) as PublicExperience | null);
  } catch {
    return undefined;
  }
}

function writeCachedExperience(value: PublicExperience | null): void {
  try {
    localStorage.setItem(EXPERIENCE_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage full or disabled: caching is only an optimisation.
  }
}

/** The live experience, or null when no event is live. Other errors propagate. */
export async function fetchLiveExperience(): Promise<PublicExperience | null> {
  try {
    const value = await api.liveExperience();
    writeCachedExperience(value);
    return value;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      writeCachedExperience(null);
      return null;
    }
    throw error;
  }
}
