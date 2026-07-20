import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to compete in Break the Bot.",
};

/** Metadata-only segment layout (pass-through); the login UI lives in page.tsx. */
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
