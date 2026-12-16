/**
 * Vitest configuration (ADR-0012).
 *
 * Reuses vite.config.ts so tests resolve modules exactly like the app does (`@/` aliases,
 * JSON imports, plugins). Tests run in jsdom and live next to the code they cover as
 * `*.test.ts(x)`.
 */
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['./src/test/setup.ts'],
      // Every test starts from a clean slate: mocks, stubbed globals, and env are restored.
      restoreMocks: true,
      unstubGlobals: true,
      unstubEnvs: true,
    },
  }),
);
