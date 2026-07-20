import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your mission control: progress, current objective, and standings.",
};

/** Metadata-only segment layout (pass-through); the dashboard UI lives in page.tsx. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
