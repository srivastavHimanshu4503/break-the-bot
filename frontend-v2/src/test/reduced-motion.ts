import { vi } from 'vitest';

/**
 * Stub `window.matchMedia` so `(prefers-reduced-motion: reduce)` matches or not.
 * Returns a function that changes the setting and notifies listeners, like the OS would.
 * Restored after each test by `unstubGlobals` (vitest.config.ts).
 */
export function stubReducedMotion(initial: boolean): (next: boolean) => void {
  let matches = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('prefers-reduced-motion') && matches;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  return (next: boolean) => {
    matches = next;
    listeners.forEach((listener) => listener());
  };
}
