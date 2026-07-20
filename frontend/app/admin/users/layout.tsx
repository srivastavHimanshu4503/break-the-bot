import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Users",
  description: "Create and manage participant accounts.",
};

/** Metadata-only segment layout (pass-through); the users UI lives in page.tsx. */
export default function AdminUsersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
