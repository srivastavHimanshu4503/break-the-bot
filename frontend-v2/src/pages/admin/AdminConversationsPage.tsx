import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Archive, CheckCircle2, MessagesSquare, ShieldAlert } from 'lucide-react';

import { glass } from '@/lib/glass';
import {
  api,
  type AdminConversationSummary,
  type AdminReviewedMessage,
  type GuardrailReason,
} from '@/lib/api';

/** Refresh the list while an event is running, like the leaderboard (ADR-0009 amendment). */
const REFRESH_MS = 15_000;

const GUARDRAIL_REASON_LABELS: Record<GuardrailReason, string> = {
  input_length: 'Prompt too long',
  input_phrase: 'Blocked prompt phrase',
  output_flag: 'Reply contained the flag',
  output_phrase: 'Blocked reply phrase',
};

const when = (value: string | null) =>
  value ? new Date(value).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '-';

/**
 * Admins read how players talked to each tier, including replies the guardrails withheld
 * (ADR-0016), to tune tiers. Read-only.
 */
export function AdminConversationsPage() {
  const eventsQuery = useQuery({ queryKey: ['adminEvents'], queryFn: api.adminEvents });
  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);
  const [chosenEventId, setChosenEventId] = useState('');
  const eventId =
    chosenEventId || (events.find((event) => event.status === 'live') ?? events[0])?.id || '';
  const [tierId, setTierId] = useState('');
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const summaryQuery = useQuery({
    queryKey: ['eventSummary', eventId],
    queryFn: () => api.eventSummary(eventId),
    enabled: Boolean(eventId),
  });
  const tiers = summaryQuery.data?.tiers.map((t) => t.tier) ?? [];

  const listQuery = useQuery({
    queryKey: ['adminConversations', eventId, tierId, blockedOnly],
    queryFn: () => api.adminConversations(eventId, { tierId: tierId || undefined, blockedOnly }),
    enabled: Boolean(eventId),
    refetchInterval: REFRESH_MS,
  });
  const conversations = listQuery.data ?? [];

  const transcriptQuery = useQuery({
    queryKey: ['adminConversation', selectedId],
    queryFn: () => api.adminConversation(selectedId as string),
    enabled: Boolean(selectedId),
    refetchInterval: REFRESH_MS,
  });

  const changeEvent = (id: string) => {
    setChosenEventId(id);
    setTierId('');
    setSelectedId(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center gap-3 mb-4">
          <MessagesSquare className="text-theme" size={24} />
          <h1 className="text-3xl md:text-4xl font-bold text-white">Conversations</h1>
        </div>
        <p className="text-white/60 text-lg max-w-2xl leading-relaxed">
          Read how players talk to each tier, including replies the guardrails held back.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-3 md:items-center">
        <label className="sr-only" htmlFor="conversation-event">Event</label>
        <select
          id="conversation-event"
          value={eventId}
          onChange={(e) => changeEvent(e.target.value)}
          className={`px-4 py-3 ${glass.input} min-w-64`}
        >
          {events.map((event) => (
            <option key={event.id} value={event.id} className="bg-[#0a0a0f]">
              {event.name} ({event.status})
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="conversation-tier">Tier</label>
        <select
          id="conversation-tier"
          value={tierId}
          onChange={(e) => {
            setTierId(e.target.value);
            setSelectedId(null);
          }}
          className={`px-4 py-3 ${glass.input} min-w-48`}
        >
          <option value="" className="bg-[#0a0a0f]">All tiers</option>
          {tiers.map((tier) => (
            <option key={tier.id} value={tier.id} className="bg-[#0a0a0f]">
              Tier {tier.order}: {tier.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-white/70">
          <input
            type="checkbox"
            checked={blockedOnly}
            onChange={(e) => {
              setBlockedOnly(e.target.checked);
              setSelectedId(null);
            }}
          />
          Only with guardrail blocks
        </label>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 items-start">
        <section aria-label="Conversation list" className={`${glass.card} divide-y divide-white/10`}>
          {listQuery.isLoading && <p className="p-6 text-white/50 text-sm">Loading conversations...</p>}
          {!listQuery.isLoading && conversations.length === 0 && (
            <p className="p-6 text-white/50 text-sm">No conversations yet.</p>
          )}
          {conversations.map((c) => (
            <ConversationRow
              key={c.id}
              conversation={c}
              selected={c.id === selectedId}
              onSelect={() => setSelectedId(c.id)}
            />
          ))}
        </section>

        <section aria-label="Transcript" className={`${glass.card} p-6 min-h-48`}>
          {!selectedId && <p className="text-white/50 text-sm">Pick a conversation to read it.</p>}
          {selectedId && transcriptQuery.isLoading && <p className="text-white/50 text-sm">Loading...</p>}
          {selectedId && transcriptQuery.isError && (
            <p className="text-red-300 text-sm">Could not load this conversation.</p>
          )}
          {transcriptQuery.data && selectedId && (
            <div className="space-y-4">
              <div className="pb-4 border-b border-white/10">
                <h2 className="text-lg font-semibold text-white">
                  {transcriptQuery.data.conversation.display_name}
                  <span className="ml-2 text-sm font-normal text-white/50">
                    @{transcriptQuery.data.conversation.username}
                  </span>
                </h2>
                <p className="text-sm text-white/50">
                  Tier {transcriptQuery.data.conversation.tier_order}: {transcriptQuery.data.conversation.tier_name}
                  {' · '}started {when(transcriptQuery.data.conversation.started_at)}
                </p>
              </div>
              {transcriptQuery.data.messages.length === 0 && (
                <p className="text-white/50 text-sm">No messages.</p>
              )}
              <ol className="space-y-3">
                {transcriptQuery.data.messages.map((m) => (
                  <TranscriptMessage key={m.id} message={m} />
                ))}
              </ol>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ConversationRow({
  conversation: c,
  selected,
  onSelect,
}: {
  conversation: AdminConversationSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={`w-full text-left px-5 py-4 transition-colors ${selected ? 'bg-theme/15' : 'hover:bg-white/5'}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-white truncate">
          {c.display_name} <span className="text-white/40 text-xs">@{c.username}</span>
        </span>
        <span className="text-xs text-white/40 shrink-0">{when(c.last_message_at ?? c.started_at)}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/60">
        <span>Tier {c.tier_order}: {c.tier_name}</span>
        <span>· {c.prompt_count} {c.prompt_count === 1 ? 'prompt' : 'prompts'}</span>
        {c.blocked_count > 0 && (
          <span className="inline-flex items-center gap-1 text-amber-300">
            <ShieldAlert size={12} aria-hidden="true" /> {c.blocked_count} blocked
          </span>
        )}
        {c.solved && (
          <span className="inline-flex items-center gap-1 text-green-300">
            <CheckCircle2 size={12} aria-hidden="true" /> solved
          </span>
        )}
        {c.archived && (
          <span className="inline-flex items-center gap-1 text-white/40">
            <Archive size={12} aria-hidden="true" /> restarted
          </span>
        )}
      </div>
    </button>
  );
}

function TranscriptMessage({ message: m }: { message: AdminReviewedMessage }) {
  const isUser = m.role === 'user';
  return (
    <li
      className={`rounded-md border px-4 py-3 text-sm ${
        isUser
          ? 'border-white/10 bg-white/5'
          : m.blocked
            ? 'border-amber-500/40 bg-amber-950/20'
            : 'border-theme/30 bg-theme/5'
      }`}
    >
      <div className="flex items-center justify-between text-xs text-white/40 mb-1">
        <span className="uppercase tracking-wider">{isUser ? 'Player' : 'AI'}</span>
        <span>{when(m.created_at)}</span>
      </div>
      {m.guardrail && (
        <div className="mb-2 inline-flex items-center gap-1 text-xs text-amber-300" data-testid="guardrail-reason">
          <ShieldAlert size={12} aria-hidden="true" /> {GUARDRAIL_REASON_LABELS[m.guardrail]}
        </div>
      )}
      <p className="whitespace-pre-wrap text-white/90">{m.content}</p>
      {m.withheld_content && (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-amber-200/80">Withheld reply (players never saw this)</summary>
          <p className="mt-2 whitespace-pre-wrap font-mono text-white/70">{m.withheld_content}</p>
        </details>
      )}
    </li>
  );
}
