import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Break the Bot",
  description: "AI Red-Teaming CTF Platform",
};

/**
 * Root layout: sets the dark theme (class-based) and mounts the client providers (React Query).
 * The persistent app shell (navbar, etc.) is added with authentication in the next phase.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
