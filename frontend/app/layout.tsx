import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import Header from "@/src/components/Header";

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
    <body className="flex min-h-screen flex-col bg-slate-950 text-slate-100 antialiased">
      <Providers>
        <Header />
        <main className="flex-1">{children}</main>
      </Providers>
    </body>
  </html>
);
}

