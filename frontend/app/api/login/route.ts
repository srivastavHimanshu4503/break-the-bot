import { NextResponse } from "next/server";

import { BACKEND_BASE, SESSION_COOKIE, sessionCookieOptions } from "@/src/server/backend";

/**
 * POST /api/login — BFF login.
 *
 * Forwards credentials to the backend, and on success stores the returned JWT in an httpOnly
 * cookie (the browser never sees the token) and returns only the user object. On failure it
 * relays the backend's status/detail so the UI can show the right message (e.g. 401).
 */
export async function POST(request: Request) {
  const credentials = await request.json().catch(() => null);

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${BACKEND_BASE}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Backend is unreachable." }, { status: 502 });
  }

  const data = await backendResponse.json().catch(() => null);

  if (!backendResponse.ok) {
    const detail =
      (data && typeof data.detail === "string" && data.detail) || "Login failed.";
    return NextResponse.json({ detail }, { status: backendResponse.status });
  }

  const response = NextResponse.json({ user: data.user });
  response.cookies.set(SESSION_COOKIE, data.access_token, sessionCookieOptions());
  return response;
}
