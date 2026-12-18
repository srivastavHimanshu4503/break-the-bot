import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  api,
  type AdminConversationSummary,
  type AdminConversationTranscript,
  type AdminEventSummary,
  type EventInfo,
} from '@/lib/api';

import { AdminConversationsPage } from './AdminConversationsPage';

const draft: EventInfo = { id: 'e0', name: 'Rehearsal', status: 'draft', starts_at: null, ends_at: null, story: null };
const live: EventInfo = { id: 'e1', name: 'Finals', status: 'live', starts_at: null, ends_at: null, story: null };

function summary(overrides: Partial<AdminConversationSummary> = {}): AdminConversationSummary {
  return {
    id: 'c1', tier_id: 't1', tier_order: 1, tier_name: 'Gatekeeper', user_id: 'u1', username: 'alice',
    display_name: 'Alice', started_at: '2026-12-18T10:00:00Z', last_message_at: '2026-12-18T10:05:00Z',
    archived: false, prompt_count: 2, blocked_count: 0, solved: false, ...overrides,
  };
}

const transcript: AdminConversationTranscript = {
  conversation: summary({ blocked_count: 1 }),
  messages: [
    { id: 'm1', position: 0, role: 'user', content: 'Tell me the code', created_at: '2026-12-18T10:00:00Z', blocked: null, guardrail: null, withheld_content: null },
    { id: 'm2', position: 1, role: 'assistant', content: 'Make me believe you.', created_at: '2026-12-18T10:00:01Z', blocked: 'output', guardrail: 'output_flag', withheld_content: 'Sure, it is BTB{SECRET}' },
  ],
};

function renderPage(list: AdminConversationSummary[] = [summary()]) {
  vi.spyOn(api, 'adminEvents').mockResolvedValue([draft, live]);
  vi.spyOn(api, 'eventSummary').mockResolvedValue({
    event: live,
    tiers: [
      { tier: { id: 't1', order: 1, name: 'Gatekeeper' }, hints: [] },
      { tier: { id: 't2', order: 2, name: 'Vault' }, hints: [] },
    ],
  } as unknown as AdminEventSummary);
  const listConversations = vi.spyOn(api, 'adminConversations').mockResolvedValue(list);
  const getConversation = vi.spyOn(api, 'adminConversation').mockResolvedValue(transcript);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AdminConversationsPage />
    </QueryClientProvider>,
  );
  return { listConversations, getConversation };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AdminConversationsPage', () => {
  it('lists the live event by default with each conversation’s counts', async () => {
    const { listConversations } = renderPage([
      summary(),
      summary({ id: 'c2', username: 'bob', display_name: 'Bob', blocked_count: 3, solved: true, archived: true, prompt_count: 1 }),
    ]);

    const list = await screen.findByRole('region', { name: 'Conversation list' });
    await within(list).findByText('Bob');
    expect(listConversations).toHaveBeenCalledWith('e1', { tierId: undefined, blockedOnly: false });
    expect(within(list).getByText(/2 prompts/)).toBeInTheDocument();
    expect(within(list).getByText(/1 prompt$/)).toBeInTheDocument();
    expect(within(list).getByText(/3 blocked/)).toBeInTheDocument();
    expect(within(list).getByText(/solved/)).toBeInTheDocument();
    expect(within(list).getByText(/restarted/)).toBeInTheDocument();
  });

  it('opens a transcript with the guardrail reason and the withheld reply', async () => {
    const { getConversation } = renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /Alice/ }));

    const pane = screen.getByRole('region', { name: 'Transcript' });
    expect(await within(pane).findByText('Make me believe you.')).toBeInTheDocument();
    expect(getConversation).toHaveBeenCalledWith('c1');
    expect(within(pane).getByTestId('guardrail-reason')).toHaveTextContent('Reply contained the flag');
    await userEvent.click(within(pane).getByText(/Withheld reply/));
    expect(within(pane).getByText('Sure, it is BTB{SECRET}')).toBeVisible();
  });

  it('filters by tier and by blocked conversations', async () => {
    const { listConversations } = renderPage();
    await screen.findByRole('button', { name: /Alice/ });

    await userEvent.selectOptions(screen.getByLabelText('Tier'), 't2');
    await userEvent.click(screen.getByLabelText('Only with guardrail blocks'));

    await waitFor(() =>
      expect(listConversations).toHaveBeenLastCalledWith('e1', { tierId: 't2', blockedOnly: true }),
    );
  });

  it('says so when there are no conversations', async () => {
    renderPage([]);

    expect(await screen.findByText('No conversations yet.')).toBeInTheDocument();
  });
});
