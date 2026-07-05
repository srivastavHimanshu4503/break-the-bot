/**
 * The single HTTP client the whole frontend uses.
 *
 * Components never call `fetch` directly — they go through typed services/hooks that use this
 * wrapper. Every request targets the **same-origin BFF** under `/api/backend/*` (added in the
 * auth phase), which forwards to the FastAPI backend and attaches the JWT from an httpOnly
 * cookie. So the browser never handles the token, and there is no CORS to configure.
 *
 * Errors are normalized to `ApiError { status, message }` so the UI can branch on status codes
 * (401/403/404/409/422/5xx) consistently. A network failure surfaces as status `0`.
 */

const BFF_BASE = "/api/backend";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BFF_BASE}${path}`, {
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

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) }),
};
