import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { BACKEND_BASE, SESSION_COOKIE, clearedCookieOptions } from "@/src/server/backend";

/**
 * GET /api/me — authentication bootstrap.
 *
 * Reads the JWT from the httpOnly cookie and asks the backend who the user is. If there is no
 * cookie, or the backend rejects the token (expired/invalid), it returns 401 — and in the
 * expired case it also clears the stale cookie so the next request is cleanly unauthenticated.
 */
export async function GET() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ detail: "Not authenticated." }, { status: 401 });
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${BACKEND_BASE}/api/v1/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Backend is unreachable." }, { status: 502 });
  }

  if (backendResponse.status === 401) {
    const expired = NextResponse.json({ detail: "Session expired." }, { status: 401 });
    expired.cookies.set(SESSION_COOKIE, "", clearedCookieOptions());
    return expired;
  }

  const data = await backendResponse.json().catch(() => null);
  if (!backendResponse.ok) {
    const detail =
      (data && typeof data.detail === "string" && data.detail) || "Failed to load profile.";
    return NextResponse.json({ detail }, { status: backendResponse.status });
  }

  return NextResponse.json(data);
}
