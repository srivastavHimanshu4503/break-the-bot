/**
 * Server-only helpers for the BFF route handlers.
 *
 * These run exclusively in Next route handlers / middleware (never in the browser). They hold
 * the backend base URL and the single place that defines the session cookie's name and options.
 * The cookie stores the backend JWT; it is httpOnly (invisible to JavaScript), SameSite=Lax,
 * and Secure in production.
 */

export const BACKEND_BASE = process.env.BACKEND_INTERNAL_URL ?? "http://localhost:8000";

/** Name of the httpOnly cookie holding the backend access token. */
export const SESSION_COOKIE = "btb_session";

/** Access-token lifetime mirrors the backend default (12h); the cookie expires with it. */
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;

export function sessionCookieOptions() {
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

/** Options for clearing the cookie (same attributes, zero lifetime). */
export function clearedCookieOptions() {
  return { ...sessionCookieOptions(), maxAge: 0 };
}
