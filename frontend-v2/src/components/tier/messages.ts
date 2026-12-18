/** Shared types and helpers for the tier workspace (GX-008, GE-005 Phase 5.4). */

import type { GuardrailKind, HintState } from '@/lib/api';

export interface Message {
  id: string;
  sender: 'user' | 'ai' | 'system';
  text: string;
  variant?: 'success' | 'error';
  timestamp?: string;
  /** The tier's guardrails wrote this reply (ADR-0016). */
  blocked?: GuardrailKind;
}

const clock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** HH:MM of a server timestamp, or of now when it is missing or invalid. */
export function formatTimestamp(dateStr?: string | null): string {
  if (!dateStr) return clock(new Date());
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? clock(new Date()) : clock(d);
}

export type HintStatus = 'locked' | 'available' | 'revealed';

/** A hint's status; older payloads have only `revealed`. */
export function hintStatus(hint: HintState): HintStatus {
  return hint.status ?? (hint.revealed ? 'revealed' : 'available');
}

/** The hint to show when the participant hasn't picked one: first available, else last revealed. */
export function defaultHintId(hints: HintState[]): string | null {
  const firstAvailable = hints.find((h) => h.status === 'available' || (!h.revealed && !h.status));
  if (firstAvailable) return firstAvailable.id;
  const lastRevealed = [...hints].reverse().find((h) => h.revealed || h.status === 'revealed');
  return (lastRevealed ?? hints[0])?.id ?? null;
}
