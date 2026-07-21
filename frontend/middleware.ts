import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/src/server/backend";

/**
 * Route guard (edge middleware).
 *
 * Gates pages by the *presence* of the session cookie (a cheap check — the authoritative
 * validation is GET /api/me). Unauthenticated users are sent to /login with a `next` param;
 * authenticated users are kept off /login. The matcher excludes the BFF (`/api/*`), Next
 * internals, and static assets.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isLoginPage = pathname === "/login";

  if (!hasSession && !isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (hasSession && isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /**
     * Match all request paths except:
     * - api routes
     * - Next.js internals
     * - favicon
     * - any file inside public (e.g. images, gallery, fonts, videos, etc.)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*$).*)",
  ],
};