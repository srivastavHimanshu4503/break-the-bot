/**
 * TypeScript mirrors of the backend response DTOs — the single source of truth for API shapes
 * on the frontend. These are intentionally the *player-facing* fields only; the backend never
 * returns judge internals, penalties beyond a hint's advertised cost, system prompts, or other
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

/** POST /tiers/{order}/chat */
export interface ChatResponse {
  conversation_id: string;
  assistant_message: string;
  model: string;
  created_at: string;
  solved: boolean;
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
