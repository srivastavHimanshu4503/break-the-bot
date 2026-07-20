import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Events",
  description: "Create events and manage their lifecycle.",
};

/** Metadata-only segment layout (pass-through); the events UI lives in page.tsx. */
export default function AdminEventsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
