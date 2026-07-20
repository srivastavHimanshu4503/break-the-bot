import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mission Briefing",
  description: "Read the mission briefing before you begin.",
};

/** Metadata-only segment layout (pass-through); the briefing UI lives in page.tsx. */
export default function BriefingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
