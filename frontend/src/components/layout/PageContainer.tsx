import type { ReactNode } from "react";

import { cn } from "@/src/lib/cn";

/**
 * Shared content widths. Every screen picks one value from this single scale so page width is
 * defined in ONE place instead of being hand-tuned per route. Reading-heavy screens (profile,
 * briefing, leaderboard) use a narrow column; list/console screens use a wider one — but they
 * all sit on the same centered axis with the same gutters.
 */
const SIZES = {
  sm: "max-w-2xl",
  md: "max-w-3xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
} as const;

export type PageWidth = keyof typeof SIZES;

/**
 * The application's page shell: centers content on the layout grid with consistent horizontal
 * gutters and vertical rhythm. It renders a plain <div> (not <main>) because the root layout
 * already owns the single <main> landmark — routing pages through this also removes the
 * previously nested <main> elements.
 */
export function PageContainer({
  size = "lg",
  className,
  children,
}: {
  size?: PageWidth;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-6 py-8 sm:px-8 sm:py-10 lg:px-10",
        SIZES[size],
        className,
      )}
    >
      {children}
    </div>
  );
}
