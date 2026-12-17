import { useSyncExternalStore } from 'react';

/**
 * The player's "reduce motion" system setting (`prefers-reduced-motion: reduce`, GX-006,
 * GX-007). When it is on, the UI drops large movement: no confetti, no counting-up numbers,
 * no zoom or blur in the prologue, and a still badge instead of the swinging 3D lanyard.
 */

const QUERY = '(prefers-reduced-motion: reduce)';

function mediaQuery(): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;
}

/** The current setting, for code outside React (e.g. the confetti celebration). */
export function prefersReducedMotion(): boolean {
  return mediaQuery()?.matches ?? false;
}

function subscribe(onChange: () => void): () => void {
  const query = mediaQuery();
  if (!query) return () => {};
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** The setting as React state; re-renders when the player changes it. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}
