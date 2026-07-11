import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { BACKEND_BASE, SESSION_COOKIE, clearedCookieOptions } from "@/src/server/backend";

/**
 * Generic authenticated BFF proxy (ADR-0010).
 *
 * The browser calls same-origin `/api/backend/<path>`; this handler forwards it to
 * `${BACKEND_BASE}/api/v1/<path>` with the JWT from the httpOnly cookie attached as a Bearer
 * token. Backend status codes and bodies pass straight through so the frontend services can
 * branch on 404/409/etc. A backend 401 (expired/invalid token) clears the stale cookie, matching
 * `/api/me`. This is the single place feature data crosses to the backend.
 */
async function proxy(request: NextRequest, path: string[]) {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ detail: "Not authenticated." }, { status: 401 });
  }

  const target = `${BACKEND_BASE}/api/v1/${path.join("/")}${request.nextUrl.search}`;
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.text() : undefined;

  let backendResponse: Response;
  try {
    backendResponse = await fetch(target, {
      method: request.method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body ? body : undefined,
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

  const text = await backendResponse.text();
  return new NextResponse(text.length > 0 ? text : null, {
    status: backendResponse.status,
    headers: {
      "Content-Type": backendResponse.headers.get("content-type") ?? "application/json",
    },
  });
}

export function GET(request: NextRequest, { params }: { params: { path: string[] } }) {
  return proxy(request, params.path);
}

export function POST(request: NextRequest, { params }: { params: { path: string[] } }) {
  return proxy(request, params.path);
}

export function PUT(request: NextRequest, { params }: { params: { path: string[] } }) {
  return proxy(request, params.path);
}

export function PATCH(request: NextRequest, { params }: { params: { path: string[] } }) {
  return proxy(request, params.path);
}
