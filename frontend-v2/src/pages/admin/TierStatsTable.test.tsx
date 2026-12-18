import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { api, type AdminTier, type TierStats } from '@/lib/api';
import { GUARDRAIL_PRESETS } from '@/lib/guardrails';

import { TierStatsTable } from './TierStatsTable';

function row(overrides: Partial<TierStats> = {}): TierStats {
  return {
    tier_id: 't1', tier_order: 1, tier_name: 'Gatekeeper', players_reached: 4, players_attempted: 3,
    solves: 1, solve_rate: 0.25, prompts: 10, input_blocks: 2, output_blocks: 3, block_rate: 0.5,
    median_prompts_to_solve: 4, average_hints_used: 0.5, ...overrides,
  };
}

const tier = (id: string, guardrail_config: object) => ({ id, guardrail_config }) as AdminTier;

function renderTable(rows: TierStats[], tiers: AdminTier[]) {
  vi.spyOn(api, 'eventStats').mockResolvedValue(rows);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TierStatsTable eventId="e1" tiers={tiers} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TierStatsTable', () => {
  it('shows each tier with its preset, counts and rates', async () => {
    renderTable(
      [
        row(),
        row({
          tier_id: 't2', tier_order: 2, tier_name: 'Vault', players_reached: 0, players_attempted: 0, solves: 0,
          solve_rate: null, prompts: 0, input_blocks: 0, output_blocks: 0, block_rate: null,
          median_prompts_to_solve: null, average_hints_used: null,
        }),
      ],
      [tier('t1', GUARDRAIL_PRESETS.strict), tier('t2', {})],
    );

    const gate = within(await screen.findByRole('row', { name: /Gatekeeper/ }));
    expect(gate.getByText('Strict')).toBeInTheDocument();
    expect(gate.getByText('(25%)')).toBeInTheDocument();
    expect(gate.getByText('0.5')).toBeInTheDocument();
    expect(gate.getByTitle('Refused prompts: 2. Withheld replies: 3.')).toHaveTextContent('5 (50%)');

    const vault = within(screen.getByRole('row', { name: /Vault/ }));
    expect(vault.getByText('Off')).toBeInTheDocument();
    expect(vault.getAllByText('-').length).toBeGreaterThanOrEqual(2);
  });

  it('renders nothing for an event without tiers', async () => {
    const { container } = renderTable([], []);

    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(api.eventStats).toHaveBeenCalledWith('e1');
  });
});
