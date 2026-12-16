/**
 * Global test setup: DOM matchers (`toBeInTheDocument`, ...) and per-test cleanup so no
 * rendered tree or browser storage leaks from one test into the next.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.localStorage.clear();
  window.sessionStorage.clear();
});
