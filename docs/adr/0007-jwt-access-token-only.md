# ADR-0007: JWT access-token-only authentication for the MVP

- **Status:** Accepted — 2026-06-30
- **Supersedes (for the MVP):** the "short-lived access + rotating refresh + session-
  revocation table" approach described in the architecture document's Authentication notes.

## Context

The architecture document originally described authentication as short-lived JWT access
tokens **plus** rotating refresh tokens **plus** a server-side session-revocation table.
CLAUDE.md, however, requires that complexity be introduced only when a concrete feature
needs it, and the product is an internal, short-lived competition at modest scale
(20–200 participants). Full refresh-token rotation and a session store add moving parts we
do not yet need.

## Decision

For the MVP, authentication uses **stateless JWT access tokens only**.

- A successful login issues a single signed JWT access token with a bounded expiry.
- The token carries these claims: `sub` (user id), `username`, `role`, `iat`, `exp`.
- **The database is the single source of truth for authorization. The `role` claim in the
  token is informational/convenience only and MUST NOT be used for authorization
  decisions.** Every authenticated request loads the `User` from the database using `sub`,
  and all authorization and state checks (participant/admin, DISABLED, LOCKED, etc.) use the
  current database record — never the token's claims. This means that if an administrator
  changes a user's role or disables their account, the change takes effect on that user's
  very next request, even though the previously-issued token is unchanged.
- **No refresh tokens** and **no server-side session/revocation table** are implemented.
- **Account status** (see the status model: ACTIVE / DISABLED / LOCKED) gates login, and —
  because every request reloads the user from the database — a DISABLED or LOCKED account is
  rejected on its **next request**, giving immediate effect for administrative disable/lock
  without a session store.
- Authentication sits behind ports (`TokenService`, `PasswordHasher`, `UserRepository`), so
  refresh tokens and revocation can be added later without changing business logic.

## Alternatives Considered

- **Access + refresh tokens + session-revocation table now (original draft):** more secure
  against stolen-token windows and supports true revocation, but adds rotation logic, a
  session table, and lifecycle complexity that is not justified for the MVP. Deferred.

## Consequences

- Simpler implementation and operation; no session storage.
- **Limitation:** a token belonging to a still-ACTIVE user cannot be revoked before it
  expires (e.g. a leaked token). This is mitigated by a bounded token lifetime and by
  per-request status checks (disable/lock take effect immediately).
- When a concrete requirement for token revocation or long-lived sessions appears, refresh
  tokens and a session/revocation table will be introduced — most likely as their own
  milestone and recorded in a follow-up ADR. Because auth is behind ports, that change will
  not touch application logic.
