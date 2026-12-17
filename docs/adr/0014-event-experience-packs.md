# ADR-0014: Each event carries its own experience pack

- **Status:** Accepted.
- **Date:** 2026-12-16.
- **Relates to:** ADR-0003 (event scoping), ADR-0009 (polling), ADR-0013 (`frontend-v2`),
  GE-004 (experience pack engine). Changes GE-004's "one pack per build" rule.

## Context

An experience pack (GE-004) sets an event's identity: story, branding, wording, screen text,
accent colour and prologue slides. Today one pack (`spider`) is compiled into `frontend-v2`,
so every event looks the same and changing it needs a rebuild. Its four prologue PNGs are
0.9 to 1.6 MB each.

The developer wants the admin to choose, per event, either a built-in pack or a pack they
fill in while creating the event (story text, prologue images, branding, wording). Light,
dark and free-form colour themes are out of scope; the accent colour is one of the existing
theme presets. Players should load the pack once and then get it from the browser cache.

## Decision

1. **The event stores pack overrides, not a whole pack.** A nullable JSONB column
   `events.experience` holds an *experience document*: the id of a built-in base pack, an
   optional theme id, and overrides for any pack field. The frontend merges base and
   overrides; every field left out falls back to the base pack. `NULL` means "the base pack
   as built". The document mirrors the pack modules, so its keys are camelCase
   (`basePack`, `themeId`, `story`, `branding`, `terminology`, `ui`, `prologueSlides`).
2. **Built-in packs stay in the frontend build.** They are bundled with content-hashed file
   names, so browsers already cache them. The backend checks only the format of `basePack`
   and `themeId` (short slugs); the frontend falls back to the default pack and its theme
   for an id it does not know. This keeps the list of packs in one place.
3. **The backend validates the document at the API boundary:** known top-level keys only,
   known keys inside `story`, `branding` and `terminology`, string length limits, at most
   300 `ui` entries (dotted keys such as `login.welcomeTitle`), at most 12 prologue
   slides, and at most 50 tier debriefs (keys `"1"` to `"50"`, 300 characters each). Every image an experience refers to must already be uploaded. React escapes all
   text when it renders, so the document is display data and is never interpreted.
4. **The event briefing stays in `events.story`.** It is already editable during a live
   event and shown on the dashboard. The pack editor shows it as the story description.
5. **Images are stored in PostgreSQL**, in an `assets` table keyed by the SHA-256 of the
   bytes. Only PNG, JPEG and WebP, detected from the file's leading bytes, up to 2 MB.
   Admins upload with `POST /api/v1/admin/assets` (raw body, so no multipart dependency).
   Uploading the same bytes twice returns the same id.
6. **Images and the live pack are public.** `GET /api/v1/assets/{sha256}` serves an image
   with `Cache-Control: public, max-age=31536000, immutable`; the id is the content hash,
   so a changed image has a new URL and a cached one never goes stale.
   `GET /api/v1/experience` returns the live event's name and experience document without
   a token, because the login page shows the pack before anyone signs in, and an `<img>`
   tag cannot send the bearer token kept in `localStorage` (ADR-0013).

## Alternatives considered

- **Images on a disk volume or in S3.** A volume is one more thing to back up and mount in
  every environment; S3 is a new service and credentials. A few images per event fit in
  PostgreSQL, which is already backed up.
- **Store the full pack on the event.** Copies about 120 strings into every event and
  freezes them, so fixes to a built-in pack never reach existing events.
- **Strict schema for all `ui` strings in the backend.** Duplicates the frontend's 89-field
  type in Python and must change with every new screen. Dotted keys with limits are enough
  to keep the data bounded; the frontend ignores keys it does not know.
- **Service worker for offline caching.** HTTP caching of content-addressed URLs already
  avoids repeat downloads, with no extra code path to debug.

## Consequences

- **Anyone can read the live event's pack and its images.** Packs must not contain secrets
  (flags, system prompts); the admin editor says so. Draft events stay private: only the
  live event's pack is public, and image URLs are unguessable 64-character hashes.
- **Unused images are deleted on request** (amendment, 2026-12-16). Replacing a slide leaves
  the old image in the table until an admin runs **Delete Unused Images** (admin Events page,
  `POST /admin/assets/cleanup`). It deletes every image that no event (draft, live or
  ended) uses as a slide or logo and that was uploaded more than 24 hours ago. The grace
  period protects images just uploaded into a form that is not saved yet; uploading the same
  bytes again restarts it. It runs on request, not on a schedule, because the backend has no
  job runner and adding one only for this is not worth it at a few MB per event.
- **`PUT /admin/events/{id}` replaces the experience** like every other field (full-update
  semantics). Clients must send the current document to keep it.
- **One more public endpoint pair** to keep cheap: both are single-row reads.
