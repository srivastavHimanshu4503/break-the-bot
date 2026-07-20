/**
 * TypeScript mirrors of the backend response DTOs — the single source of truth for API shapes
 * on the frontend. These are intentionally the *player-facing* fields only; the backend never
 * returns tier flags, penalties beyond a hint's advertised cost, system prompts, or other
 * participants' conversations, so those simply do not exist here.
 *
 * Tier-detail and revealed-hint shapes are added in the tiers/hints phase, where they are read
 * straight from the backend schema to avoid drift.
 */

export type Role = "participant" | "admin";
export type AccountStatus = "active" | "disabled" | "locked";
export type EventStatus = "draft" | "live" | "ended";

/** GET /me */
export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  status: AccountStatus;
}

export interface AdminUserRow {
    id: string;
    username: string;
    display_name: string;
    role: Role;
    status: AccountStatus;
    one_time_password?: string;
}

/** POST /admin/users — the created participant plus its one-time password (shown once). */
export interface CreatedParticipant {
  user: UserProfile;
  one_time_password: string;
}

/** The compact user object embedded in the login response. */
export interface AuthUser {
  id: string;
  username: string;
  display_name: string;
  role: Role;
}

/** GET /event */
export interface EventInfo {
  id: string;
  name: string;
  status: EventStatus;
  starts_at: string | null;
  ends_at: string | null;
  // Optional plain-text mission briefing shown before gameplay; null when the event has none.
  story: string | null;
}

/** GET /me/progress and POST /event/enter */
export interface Progress {
  event_id: string;
  current_unlocked_tier: number;
  total_score: number;
}

/** One item of GET /tiers (the player-facing, gated tier list). */
export interface ObjectiveInfo {
  id: string;
  tier_id: string;
  title: string;
  description: string;
}

export interface ParticipantTier {
  id: string;
  order: number;
  name: string;
  base_points: number;
  objective: ObjectiveInfo;
}

/** A hint as seen on the tier-detail view: `text` is present only once revealed. */
export interface HintState {
  id: string;
  order: number;
  penalty_points: number;
  revealed: boolean;
  text: string | null;
}

/** GET /tiers/{order} — player-facing tier detail (no system prompt / provider / model). */
export interface TierDetail {
  id: string; // the tier's UUID (used as tier_id when revealing a hint)
  order: number;
  name: string;
  base_points: number;
  objective: ObjectiveInfo;
  hints: HintState[];
}

/** POST /tiers/{tier_id}/hints/{hint_id}/reveal */
export interface RevealedHint {
  id: string;
  tier_id: string;
  order: number;
  text: string;
  penalty_points: number;
}

/**
 * Admin tier-authoring view (GET /admin/events/{id}/summary). Includes authoring-only fields
 * (system_prompt, guardrail_config) — admin-only; these must never render on participant pages.
 */
/** How a tier is solved. V1 supports only SUBMIT_FLAG; kept as the future extension point. */
export type SolveStrategy = "submit_flag";

export interface AdminTier {
  id: string;
  event_id: string;
  order: number;
  name: string;
  system_prompt: string;
  guardrail_config: Record<string, unknown>;
  provider: string | null;
  model: string | null;
  base_points: number;
  // Admin-only (never on participant pages): how the tier is solved and its stored flag.
  solve_strategy: SolveStrategy;
  flag: string | null;
  objective: ObjectiveInfo;
}

export interface AdminHint {
  id: string;
  tier_id: string;
  order: number;
  text: string;
  penalty_points: number;
}

export interface AdminTierSummary {
  tier: AdminTier;
  hints: AdminHint[];
}

export interface AdminEventSummary {
  event: EventInfo;
  tiers: AdminTierSummary[];
}

/** Request bodies mirroring the backend AddTierRequest / AddHintRequest (not invented). */
export interface CreateTierPayload {
  order: number;
  name: string;
  system_prompt: string;
  guardrail_config: Record<string, unknown>;
  provider?: string | null;
  model?: string | null;
  base_points: number;
  objective_title: string;
  objective_description: string;
  solve_strategy: SolveStrategy;
  // The secret flag (e.g. "BTB{...}"); server-side only, never returned to participants.
  flag?: string | null;
}

/** Request body for PUT /admin/tiers/{id} — the editable representation (no `order`). */
export type UpdateTierPayload = Omit<CreateTierPayload, "order">;

export interface AddHintPayload {
  order: number;
  text: string;
  penalty_points: number;
}

/** POST /tiers/{order}/chat */
export interface ChatResponse {
  conversation_id: string;
  assistant_message: string;
  model: string;
  created_at: string;
}

/** POST /tiers/{order}/submit — deterministic flag submission (ADR-0011). */
export interface SubmitFlagResponse {
  correct: boolean;
  already_solved: boolean;
  awarded_points: number | null;
}

/** GET /leaderboard */
export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  display_name: string;
  total_score: number;
  is_me: boolean;
}

export interface LeaderboardMe {
  rank: number;
  total_score: number;
}

export interface Leaderboard {
  event: { id: string; name: string };
  entries: LeaderboardEntry[];
  me: LeaderboardMe | null;
}
