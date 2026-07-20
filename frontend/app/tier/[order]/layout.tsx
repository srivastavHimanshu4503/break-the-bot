import type { Metadata } from "next";

/** Dynamic per-tier title (e.g. "Tier 3 · Break the Bot"); UI lives in page.tsx. */
export function generateMetadata({ params }: { params: { order: string } }): Metadata {
  return {
    title: `Tier ${params.order}`,
    description: "Break this tier's AI, capture the flag, and unlock the next.",
  };
}

export default function TierLayout({ children }: { children: React.ReactNode }) {
  return children;
}
