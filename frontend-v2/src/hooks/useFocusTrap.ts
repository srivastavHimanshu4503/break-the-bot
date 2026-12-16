import { useEffect, useRef } from 'react';

/**
 * Keep keyboard focus inside a dialog while it is open (WCAG 2.1, GX-007).
 *
 * - On open, focus moves into the dialog: to an element marked `data-autofocus`, else the
 *   first form field, else the first focusable element.
 * - Tab and Shift+Tab cycle through the dialog's own controls and never reach the page
 *   behind it.
 * - On close, focus returns to the element that had it before (usually the button that
 *   opened the dialog).
 *
 * Attach the returned ref to the dialog's container.
 */
export function useFocusTrap<T extends HTMLElement = HTMLDivElement>(active: boolean) {
  const containerRef = useRef<T>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!active || !container) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const initial =
      container.querySelector<HTMLElement>('[data-autofocus]') ??
      focusableIn(container).find((el) => el.matches('input, select, textarea')) ??
      focusableIn(container)[0];
    if (initial) {
      initial.focus();
    } else {
      if (!container.hasAttribute('tabindex')) container.tabIndex = -1;
      container.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = focusableIn(container);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      const outside = !(current instanceof Node) || !container.contains(current);
      if (event.shiftKey && (outside || current === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (outside || current === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (opener && opener.isConnected) opener.focus();
    };
  }, [active]);

  return containerRef;
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** Focusable elements in document order, skipping content of collapsed <details>. */
export function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    // A collapsed <details> hides everything inside it except its own <summary>.
    for (let node = el.parentElement; node && node !== container; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement && !node.open) {
        const isOwnSummary = el.tagName === 'SUMMARY' && el.parentElement === node;
        if (!isOwnSummary) return false;
      }
    }
    return true;
  });
}
