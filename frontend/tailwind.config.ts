import type { Config } from "tailwindcss";

/**
 * Tailwind configuration.
 *
 * `darkMode: "class"` (we default to dark). The `theme.extend` below maps the design-system
 * tokens defined in `app/globals.css` to Tailwind utilities (semantic colors, radii, soft
 * shadows, the Inter font, and a few subtle animations). These are ADDITIVE — the default
 * palette (slate/sky/etc.) still resolves, so existing components keep working while new
 * primitives adopt the token names (`bg-surface`, `text-muted-foreground`, `border-border`…).
 */
const withOpacity = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: withOpacity("--background"),
        surface: {
          DEFAULT: withOpacity("--surface"),
          2: withOpacity("--surface-2"),
        },
        overlay: withOpacity("--overlay"),
        border: withOpacity("--border"),
        "border-strong": withOpacity("--border-strong"),
        foreground: withOpacity("--foreground"),
        muted: {
          foreground: withOpacity("--muted-foreground"),
        },
        subtle: {
          foreground: withOpacity("--subtle-foreground"),
        },
        primary: {
          DEFAULT: withOpacity("--primary"),
          foreground: withOpacity("--primary-foreground"),
        },
        success: {
          DEFAULT: withOpacity("--success"),
          foreground: withOpacity("--success-foreground"),
        },
        danger: {
          DEFAULT: withOpacity("--danger"),
          foreground: withOpacity("--danger-foreground"),
        },
        warning: {
          DEFAULT: withOpacity("--warning"),
          foreground: withOpacity("--warning-foreground"),
        },
        ring: withOpacity("--ring"),
      },
      borderRadius: {
        // The whole non-pill scale derives from the single `--radius` token, so changing that
        // one value in globals.css restyles every corner in the app. `full` stays a pill.
        DEFAULT: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 6px)",
        md: "calc(var(--radius) - 4px)",
        lg: "var(--radius)",
        xl: "calc(var(--radius) + 4px)",
        "2xl": "calc(var(--radius) + 10px)",
        "3xl": "calc(var(--radius) + 18px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        // Soft, layered elevation for cards, popovers, and dialogs.
        card: "0 1px 2px rgb(0 0 0 / 0.4), 0 1px 3px rgb(0 0 0 / 0.3)",
        elevated:
          "0 4px 12px rgb(0 0 0 / 0.4), 0 2px 6px rgb(0 0 0 / 0.3), inset 0 1px 0 rgb(255 255 255 / 0.03)",
        overlay: "0 24px 60px -12px rgb(0 0 0 / 0.7), 0 8px 24px -8px rgb(0 0 0 / 0.5)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.98) translateY(4px)" },
          to: { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out",
        "scale-in": "scale-in 0.16s ease-out",
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
  plugins: [],
};

export default config;
