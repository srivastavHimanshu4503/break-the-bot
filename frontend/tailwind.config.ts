import type { Config } from "tailwindcss";

/**
 * Tailwind configuration.
 *
 * `darkMode: "class"` lets us toggle dark mode via a class on <html> (we default to dark for
 * this milestone). Content globs cover the App Router routes and our `src/` UI code so unused
 * utilities are purged from the production build.
 */
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
};

export default config;
