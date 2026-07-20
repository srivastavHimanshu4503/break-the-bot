import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Live standings for the current competition.",
};

/** Metadata-only segment layout (pass-through); the leaderboard UI lives in page.tsx. */
export default function LeaderboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
