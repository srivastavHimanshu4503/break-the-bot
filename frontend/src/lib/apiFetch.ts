/**
 * The single HTTP client the whole frontend uses.
 *
 * Components never call `fetch` directly — they go through typed services/hooks that use this
 * wrapper. Every request targets the **same-origin BFF** (Next route handlers), which forwards
 * to the FastAPI backend and attaches the JWT from an httpOnly cookie. So the browser never
 * handles the token, and there is no CORS to configure. Two bound clients exist:
 *   - `authApi` → the auth/session handlers at `/api/*` (login, logout, me) that manage the cookie.
 *   - `api`     → the data proxy at `/api/backend/*` (added when the first data call lands).
 *
 * Errors are normalized to `ApiError { status, message }` so the UI can branch on status codes
 * (401/403/404/409/422/5xx) consistently. A network failure surfaces as status `0`.
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(base: string, path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      credentials: "include", // send/receive the httpOnly auth cookie
    });
  } catch {
    throw new ApiError(0, "Network error — check your connection and try again.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, extractMessage(body, response.status));
  }

  return body as T;
}

/** FastAPI returns `{ "detail": "..." }`; fall back to a generic, status-aware message. */
function extractMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const detail = (body as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return `Request failed (HTTP ${status}).`;
}

function client(base: string) {
  return {
    get: <T>(path: string) => request<T>(base, path),
    post: <T>(path: string, body?: unknown) =>
      request<T>(base, path, {
        method: "POST",
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    put: <T>(path: string, body?: unknown) =>
      request<T>(base, path, {
        method: "PUT",
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    patch: <T>(path: string, body?: unknown) =>
      request<T>(base, path, {
        method: "PATCH",
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
  };
}

/** Data proxy client (used by feature services from the next phase onward). */
export const api = client("/api/backend");

/** Auth/session client for the cookie-managing BFF handlers. */
export const authApi = client("/api");

/**
 * Extract a user-facing message from a thrown error: the backend's friendly `ApiError` detail
 * when available, otherwise a caller-provided fallback. Shared so pages don't each re-implement
 * the `err instanceof ApiError ? err.message : fallback` branch.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}
