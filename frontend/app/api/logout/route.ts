import { NextResponse } from "next/server";

import { SESSION_COOKIE, clearedCookieOptions } from "@/src/server/backend";

/**
 * POST /api/logout — clears the session cookie. The backend JWT is stateless, so there is
 * nothing to revoke server-side; dropping the cookie ends the session.
 */
export async function POST() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, "", clearedCookieOptions());
  return response;
}
