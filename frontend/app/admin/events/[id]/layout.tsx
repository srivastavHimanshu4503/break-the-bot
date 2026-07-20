import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Event detail",
  description: "Manage an event's tiers and hints.",
};

/** Metadata-only segment layout (pass-through); the event-detail UI lives in page.tsx. */
export default function AdminEventDetailLayout({ children }: { children: React.ReactNode }) {
  return children;
}
