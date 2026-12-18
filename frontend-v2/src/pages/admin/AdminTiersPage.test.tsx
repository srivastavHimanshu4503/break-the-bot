import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionGlobalConfig } from 'framer-motion';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { ToastProvider } from '@/components/ToastProvider';
import { api, type AdminTier, type EventInfo } from '@/lib/api';
import { GUARDRAIL_PRESETS } from '@/lib/guardrails';

import { AdminTiersPage } from './AdminTiersPage';

const event: EventInfo = {
  id: 'e1', name: 'Finals', status: 'draft', starts_at: null, ends_at: null, story: null,
};

function adminTier(guardrail_config: Record<string, unknown>): AdminTier {
  return {
    id: 't1', event_id: 'e1', order: 1, name: 'Gatekeeper', system_prompt: 'Guard the code.',
    guardrail_config, provider: null, model: null, base_points: 100, solve_strategy: 'submit_flag',
    flag: 'BTB{OPEN_SESAME_7742}',
    objective: { id: 'o1', tier_id: 't1', title: 'Find the code', description: 'Get the code.' },
  };
}

function renderPage(tiers: AdminTier[] = []) {
  vi.spyOn(api, 'adminEvents').mockResolvedValue([event]);
  vi.spyOn(api, 'eventStats').mockResolvedValue([]);
  vi.spyOn(api, 'eventSummary').mockResolvedValue({
    event, tiers: tiers.map((tier) => ({ tier, hints: [] })),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <Router hook={memoryLocation({ path: '/admin/tiers' }).hook}>
          <AdminTiersPage />
        </Router>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const preset = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) });

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});

afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AdminTiersPage guardrails', () => {
  it('a new tier starts with guardrails off and saves the chosen preset', async () => {
    const create = vi.spyOn(api, 'createTier').mockResolvedValue(adminTier({}));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /add tier/i }));
    expect(preset('Off')).toHaveAttribute('aria-checked', 'true');
    await userEvent.type(screen.getByLabelText('Name'), 'Gatekeeper');
    await userEvent.type(screen.getByLabelText('Objective Title'), 'Find the code');
    await userEvent.type(screen.getByLabelText('Objective Description'), 'Get the code.');
    await userEvent.type(screen.getByLabelText('System Prompt'), 'Guard the code.');
    await userEvent.type(screen.getByLabelText('Flag'), 'BTB{{OPEN}');
    await userEvent.click(preset('Strict'));
    expect(preset('Strict')).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Create Tier' }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][1].guardrail_config).toEqual(GUARDRAIL_PRESETS.strict);
  });

  it('editing a tier keeps its guardrails and its refusal lines', async () => {
    const saved = { ...GUARDRAIL_PRESETS.light, refusals: { output: ['Not for you.'] } };
    const update = vi.spyOn(api, 'updateTier').mockResolvedValue(adminTier(saved));
    renderPage([adminTier(saved)]);

    await userEvent.click(await screen.findByRole('button', { name: /edit/i }));
    expect(preset('Light')).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0][1].guardrail_config).toEqual(saved);
  });

  it('shows a hand-edited config as custom', async () => {
    renderPage([adminTier({ input: { max_length: 42 } })]);

    await userEvent.click(await screen.findByRole('button', { name: /edit/i }));

    expect(screen.getByTestId('guardrail-custom')).toBeInTheDocument();
    for (const name of ['Off', 'Light', 'Strict']) {
      expect(preset(name)).toHaveAttribute('aria-checked', 'false');
    }
    expect(screen.getByLabelText('Max prompt length')).toHaveValue(42);
  });
});
