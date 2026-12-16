import { useEffect, useRef } from 'react';

/**
 * Call `onEscape` when the Escape key is pressed while `active` is true.
 *
 * Used by every dialog and overlay so keyboard users can dismiss them (WCAG 2.1, GX-007).
 * Listens on `document`, so it works wherever focus is inside the page.
 * The latest `onEscape` is kept in a ref, so callers can pass an inline function
 * without re-subscribing the listener on every render.
 */
export function useEscapeKey(active: boolean, onEscape: () => void): void {
  const onEscapeRef = useRef(onEscape);

  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onEscapeRef.current();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [active]);
}
