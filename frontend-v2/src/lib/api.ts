import type { GuardrailConfig } from './guardrails';

export type Role = 'participant' | 'admin';

export type AccountStatus = 'active' | 'disabled' | 'locked';
export type EventStatus = 'draft' | 'live' | 'ended';
export type SolveStrategy = 'submit_flag';

export interface AuthUser {
  id: string;
  username: string;
  display_name: string;
  role: Role;
}

export interface UserProfile extends AuthUser {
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

export interface CreatedParticipant {
  user: UserProfile;
  one_time_password: string;
}

export interface EventInfo {
  id: string;
  name: string;
  status: EventStatus;
  starts_at: string | null;
  ends_at: string | null;
  story: string | null;
  /** The event's experience pack overrides (ADR-0014); null means the default pack. */
  experience?: ExperienceDocument | null;
}

/** Overrides an event applies on top of a built-in experience pack (ADR-0014). */
export interface ExperienceDocument {
  basePack?: string;
  themeId?: string;
  story?: { title?: string; subtitle?: string; prologueTitle?: string };
  branding?: {
    aiName?: string;
    companyName?: string;
    organizationName?: string;
    supportName?: string;
    playerTitle?: string;
    targetAiSysLabel?: string;
    /** Asset id of the organiser logo. */
    logo?: string;
  };
  terminology?: Partial<Record<
    'tier' | 'tierPlural' | 'missionControl' | 'objective' | 'hint' | 'hintPlural' | 'flag'
    | 'leaderboard' | 'profile' | 'dashboard' | 'chat',
    string
  >>;
  /** Screen text by dotted key, e.g. `login.welcomeTitle`. */
  ui?: Record<string, string>;
  prologueSlides?: { title: string; image: string }[];
  /** Closing line the tier's AI says when that tier is solved, by tier order ("1" to "50"). */
  debriefs?: Record<string, string>;
}

/** `GET /experience`: the live event's pack, readable before sign-in. */
export interface PublicExperience {
  event_name: string;
  story: string | null;
  experience: ExperienceDocument | null;
}

export interface UploadedAsset {
  id: string;
  content_type: string;
  size: number;
}

/** Achievement badge codes (ADR-0015). */
export type BadgeCode = 'first_break' | 'clean_break' | 'few_words' | 'quick_break' | 'first_blood' | 'bot_breaker';

export interface EarnedBadge {
  code: BadgeCode;
  /** The tier whose solve earned it; null if that tier was deleted. */
  tier_id: string | null;
  awarded_at: string;
}

export interface Progress {
  event_id: string;
  current_unlocked_tier: number;
  total_score: number;
  /** Badges earned in this event, in award order. */
  badges?: EarnedBadge[];
}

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

export interface MessageState {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  position: number;
  created_at: string | null;
  /** Set when the tier's guardrails wrote this reply (ADR-0016). */
  blocked?: GuardrailKind | null;
}

export interface ConversationState {
  id: string;
  messages: MessageState[];
}

export interface CompletionState {
  id: string;
  base_points: number;
  penalty_points: number;
  awarded_points: number;
  solved_at: string;
}

export interface HintState {
  id: string;
  order: number;
  penalty_points: number;
  revealed: boolean;
  text: string | null;
  status?: 'locked' | 'available' | 'revealed';
  unavailable_reason?: string | null;
}

export interface TierDetail extends ParticipantTier {
  hints: HintState[];
  conversation?: ConversationState | null;
  completion?: CompletionState | null;
}

export interface RevealedHint {
  id: string;
  tier_id: string;
  order: number;
  text: string;
  penalty_points: number;
  status?: string;
  already_revealed?: boolean;
  penalty_applied?: number;
  message?: string;
}

/** Which guardrail refused a turn: the prompt (`input`) or the AI's reply (`output`). */
export type GuardrailKind = 'input' | 'output';

export interface ChatResponse {
  conversation_id: string;
  assistant_message: string;
  model: string;
  created_at: string;
  blocked?: GuardrailKind | null;
}

export interface SubmitFlagResponse {
  correct: boolean;
  already_solved: boolean;
  awarded_points: number | null;
  /** Badges this solve earned. */
  badges_awarded?: BadgeCode[];
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  display_name: string;
  total_score: number;
  is_me: boolean;
}

export interface Leaderboard {
  event: { id: string; name: string };
  entries: LeaderboardEntry[];
  me: { rank: number; total_score: number } | null;
}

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

export interface CreateTierPayload {
  order: number;
  name: string;
  system_prompt: string;
  guardrail_config: GuardrailConfig;
  provider?: string | null;
  model?: string | null;
  base_points: number;
  objective_title: string;
  objective_description: string;
  solve_strategy: SolveStrategy;
  flag?: string | null;
}

export type UpdateTierPayload = Omit<CreateTierPayload, 'order'>;

/** Why the guardrails replaced a reply (ADR-0016). Admin views only. */
export type GuardrailReason = 'input_length' | 'input_phrase' | 'output_flag' | 'output_phrase';

export interface AdminConversationSummary {
  id: string;
  tier_id: string;
  tier_order: number;
  tier_name: string;
  user_id: string;
  username: string;
  display_name: string;
  started_at: string;
  last_message_at: string | null;
  archived: boolean;
  prompt_count: number;
  blocked_count: number;
  solved: boolean;
}

export interface AdminReviewedMessage {
  id: string;
  position: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  blocked: GuardrailKind | null;
  guardrail: GuardrailReason | null;
  /** The model's real reply when the guardrails withheld it. */
  withheld_content: string | null;
}

export interface AdminConversationTranscript {
  conversation: AdminConversationSummary;
  messages: AdminReviewedMessage[];
}

export interface TierStats {
  tier_id: string;
  tier_order: number;
  tier_name: string;
  players_reached: number;
  players_attempted: number;
  solves: number;
  /** Solves per player who reached the tier; null when nobody has. */
  solve_rate: number | null;
  prompts: number;
  input_blocks: number;
  output_blocks: number;
  /** Share of prompts the guardrails refused or withheld; null without prompts. */
  block_rate: number | null;
  median_prompts_to_solve: number | null;
  average_hints_used: number | null;
}

export interface ConversationFilters {
  tierId?: string;
  blockedOnly?: boolean;
}

export interface AddHintPayload {
  order: number;
  text: string;
  penalty_points: number;
}

export type UpdateHintPayload = Omit<AddHintPayload, 'order'>;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
  }
}

function getApiBaseUrl() {
  return (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8000/api/v1';
}

const API_BASE_URL = getApiBaseUrl();

/** Public, year-long-cached URL of an uploaded image (ADR-0014). */
export function assetUrl(assetId: string): string {
  return `${API_BASE_URL}/assets/${assetId}`;
}

const TOKEN_KEY = 'btb_access_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();

  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  const body = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message =
      typeof body?.detail === 'string'
        ? body.detail
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, body);
  }

  return body as T;
}

const jsonBody = (body: unknown) => JSON.stringify(body);

export const api = {
  login: async (username: string, password: string) => {
    const response = await request<{ access_token: string; token_type: string; user: AuthUser }>(
      '/auth/login',
      { method: 'POST', body: jsonBody({ username, password }) },
    );
    setToken(response.access_token);
    return response.user;
  },
  me: () => request<UserProfile>('/me'),
  updateDisplayName: (display_name: string) =>
    request<UserProfile>('/me/display-name', {
      method: 'PATCH',
      body: jsonBody({ display_name }),
    }),
  progress: () => request<Progress>('/me/progress'),
  event: () => request<EventInfo>('/event'),
  /** The live event's pack; public (works before sign-in). Rejects with 404 when none is live. */
  liveExperience: () => request<PublicExperience>('/experience'),
  enterEvent: () => request<Progress>('/event/enter', { method: 'POST' }),
  tiers: () => request<ParticipantTier[]>('/tiers'),
  tier: (order: number) => request<TierDetail>(`/tiers/${order}`),
  chat: (order: number, message: string) =>
    request<ChatResponse>(`/tiers/${order}/chat`, {
      method: 'POST',
      body: jsonBody({ message }),
    }),
  /** Start a fresh conversation with the tier; the old one is archived (ADR-0002). */
  resetConversation: (order: number) =>
    request<null>(`/tiers/${order}/conversation/reset`, { method: 'POST' }),
  submitFlag: (order: number, flag: string) =>
    request<SubmitFlagResponse>(`/tiers/${order}/submit`, {
      method: 'POST',
      body: jsonBody({ flag }),
    }),
  revealHint: (tierId: string, hintId: string) =>
    request<RevealedHint>(`/tiers/${tierId}/hints/${hintId}/reveal`, { method: 'POST' }),
  leaderboard: () => request<Leaderboard>('/leaderboard'),
  adminUsers: () => request<AdminUserRow[]>('/admin/users'),
  createParticipant: (username: string, display_name: string) =>
    request<CreatedParticipant>('/admin/users', {
      method: 'POST',
      body: jsonBody({ username, display_name }),
    }),
  adminEvents: () => request<EventInfo[]>('/admin/events'),
  createEvent: (payload: { name: string; story?: string | null; experience?: ExperienceDocument | null }) =>
    request<EventInfo>('/admin/events', {
      method: 'POST',
      body: jsonBody(payload),
    }),
  /** Delete uploaded images no event uses (uploads from the last 24 hours are kept). */
  cleanupAssets: () =>
    request<{ deleted: number; freed_bytes: number }>('/admin/assets/cleanup', { method: 'POST' }),
  /** Upload an image for an experience pack; returns its asset id (ADR-0014). */
  uploadAsset: (file: Blob) =>
    request<UploadedAsset>('/admin/assets', {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    }),
  updateEvent: (id: string, payload: Partial<Pick<EventInfo, 'name' | 'starts_at' | 'ends_at' | 'story' | 'experience'>>) =>
    request<EventInfo>(`/admin/events/${id}`, {
      method: 'PUT',
      body: jsonBody(payload),
    }),
  activateEvent: (id: string) => request<EventInfo>(`/admin/events/${id}/activate`, { method: 'POST' }),
  endEvent: (id: string) => request<EventInfo>(`/admin/events/${id}/end`, { method: 'POST' }),
  restartEvent: (id: string) => request<EventInfo>(`/admin/events/${id}/restart`, { method: 'POST' }),
  deleteEvent: (id: string) => request<void>(`/admin/events/${id}`, { method: 'DELETE' }),
  adminLeaderboard: () => request<Leaderboard>('/admin/leaderboard'),
  eventSummary: (eventId: string) => request<AdminEventSummary>(`/admin/events/${eventId}/summary`),
  adminConversations: (eventId: string, { tierId, blockedOnly }: ConversationFilters = {}) => {
    const params = new URLSearchParams();
    if (tierId) params.set('tier_id', tierId);
    if (blockedOnly) params.set('blocked_only', 'true');
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<AdminConversationSummary[]>(`/admin/events/${eventId}/conversations${query}`);
  },
  eventStats: (eventId: string) => request<TierStats[]>(`/admin/events/${eventId}/stats`),
  adminConversation: (conversationId: string) =>
    request<AdminConversationTranscript>(`/admin/conversations/${conversationId}`),
  createTier: (eventId: string, payload: CreateTierPayload) =>
    request<AdminTier>(`/admin/events/${eventId}/tiers`, {
      method: 'POST',
      body: jsonBody(payload),
    }),
  getTier: (tierId: string) => request<AdminTier>(`/admin/tiers/${tierId}`),
  getHints: (tierId: string) => request<AdminHint[]>(`/admin/tiers/${tierId}/hints`),
  updateTier: (tierId: string, payload: UpdateTierPayload) =>
    request<AdminTier>(`/admin/tiers/${tierId}`, {
      method: 'PUT',
      body: jsonBody(payload),
    }),
  deleteTier: (tierId: string) =>
    request<void>(`/admin/tiers/${tierId}`, {
      method: 'DELETE',
    }),
  addHint: (tierId: string, payload: AddHintPayload) =>
    request<AdminHint>(`/admin/tiers/${tierId}/hints`, {
      method: 'POST',
      body: jsonBody(payload),
    }),
  updateHint: (hintId: string, payload: UpdateHintPayload) =>
    request<AdminHint>(`/admin/hints/${hintId}`, {
      method: 'PUT',
      body: jsonBody(payload),
    }),
  deleteHint: (hintId: string) =>
    request<void>(`/admin/hints/${hintId}`, {
      method: 'DELETE',
    }),
};
