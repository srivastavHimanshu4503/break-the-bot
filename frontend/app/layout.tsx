import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import Header from "@/src/components/Header";
import VantaBackground from "@/src/components/VantaBackground";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const DESCRIPTION =
  "An internal AI red-teaming competition platform. Bypass a guarded AI assistant's guardrails, capture the flag, and climb the live leaderboard.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Break the Bot",
    template: "%s · Break the Bot",
  },
  description: DESCRIPTION,
  applicationName: "Break the Bot",
  keywords: ["AI red-teaming", "CTF", "prompt injection", "security", "leaderboard"],
  openGraph: {
    type: "website",
    siteName: "Break the Bot",
    title: "Break the Bot",
    description: DESCRIPTION,
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "Break the Bot",
    description: DESCRIPTION,
  },
  robots: {
    // Internal competition tool — keep it out of search indexes by default.
    index: false,
    follow: false,
  },
};

/**
 * Root layout: dark theme (class-based) + the design-system font/tokens, and mounts the client
 * providers (React Query). The Header (InMobi | Glance logo + event badge) is preserved as-is.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return(
    <html lang="en" className={`dark ${inter.variable}`}>
      <body className="flex min-h-screen flex-col bg-transparent font-sans text-foreground antialiased">
        <VantaBackground effect={"fog"} />

        <Providers>
          <div className="relative z-10">
            <Header/>
          </div>

          <main className="relative z-10 flex-1">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
