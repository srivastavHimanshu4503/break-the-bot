import { NextResponse } from "next/server";

/**
 * Frontend liveness endpoint.
 *
 * Lets the orchestrator probe the Next.js server itself (separate from the
 * backend's /healthz). Kept trivial on purpose — it only reports that the
 * frontend process can serve requests.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ status: "ok", service: "break-the-bot-frontend" });
}
