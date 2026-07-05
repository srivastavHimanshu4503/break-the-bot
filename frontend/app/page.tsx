/**
 * Landing page (foundation placeholder).
 *
 * This is a Server Component (the App Router default). It performs a server-side
 * health check against the backend so the foundation milestone visibly proves
 * the two services can talk. It is now behind authentication (middleware), so it
 * doubles as a place to verify login/logout until the dashboard lands (Phase 3).
 */

import { LogoutButton } from "@/src/components/LogoutButton";

async function getBackendHealth(): Promise<string> {
  const base = process.env.BACKEND_INTERNAL_URL ?? "http://localhost:8000";
  try {
    const res = await fetch(`${base}/healthz`, { cache: "no-store" });
    if (!res.ok) return `unreachable (HTTP ${res.status})`;
    const data = (await res.json()) as { status: string };
    return data.status;
  } catch {
    return "unreachable";
  }
}

export default async function Home() {
  const backendStatus = await getBackendHealth();

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "system-ui, sans-serif",
        gap: "0.75rem",
      }}
    >
      <h1 style={{ fontSize: "2rem", fontWeight: 700 }}>Break the Bot</h1>
      <p style={{ opacity: 0.7 }}>AI Red-Teaming CTF Platform — foundation is up.</p>
      <p>
        Backend health:{" "}
        <strong style={{ color: backendStatus === "ok" ? "#16a34a" : "#dc2626" }}>
          {backendStatus}
        </strong>
      </p>
      <LogoutButton />
    </main>
  );
}
