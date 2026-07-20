import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profile",
  description: "View your account and edit your display name.",
};

/** Metadata-only segment layout (pass-through); the profile UI lives in page.tsx. */
export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
