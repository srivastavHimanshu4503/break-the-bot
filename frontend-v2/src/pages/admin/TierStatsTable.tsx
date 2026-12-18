import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';

import { glass } from '@/lib/glass';
import { api, type AdminTier, type TierStats } from '@/lib/api';
import { formFromConfig, presetOf, type GuardrailPresetChoice } from '@/lib/guardrails';

/** Same refresh as the leaderboard and the conversation list. */
const REFRESH_MS = 15_000;

const PRESET_NAMES: Record<GuardrailPresetChoice, string> = {
  off: 'Off', light: 'Light', strict: 'Strict', custom: 'Custom',
};

const percent = (value: number | null) => (value === null ? '-' : `${Math.round(value * 100)}%`);
const decimal = (value: number | null) =>
  value === null ? '-' : Number.isInteger(value) ? String(value) : value.toFixed(1);

interface Props {
  eventId: string;
  tiers: AdminTier[];
}

/** How each tier of the event is playing, beside its guardrail preset, to tune difficulty. */
export function TierStatsTable({ eventId, tiers }: Props) {
  const statsQuery = useQuery({
    queryKey: ['eventStats', eventId],
    queryFn: () => api.eventStats(eventId),
    enabled: Boolean(eventId),
    refetchInterval: REFRESH_MS,
  });
  const rows: TierStats[] = statsQuery.data ?? [];
  const presetFor = (tierId: string) => {
    const tier = tiers.find((t) => t.id === tierId);
    return tier ? PRESET_NAMES[presetOf(formFromConfig(tier.guardrail_config))] : '-';
  };

  if (!eventId || (rows.length === 0 && !statsQuery.isLoading)) return null;

  return (
    <section aria-labelledby="tier-stats-heading" className={`${glass.card} p-6 overflow-x-auto`}>
      <h2 id="tier-stats-heading" className="text-xl font-semibold text-white flex items-center gap-2 mb-1">
        <BarChart3 size={20} className="text-theme" aria-hidden="true" /> How tiers are playing
      </h2>
      <p className="text-sm text-white/50 mb-4">
        Reached: players who unlocked the tier. Prompts to solve and hints are for players who
        solved it. Blocked counts refused prompts and withheld replies.
      </p>
      {statsQuery.isError && <p className="text-sm text-red-300">Could not load the statistics.</p>}
      <table className="w-full text-sm text-left">
        <thead className="text-xs uppercase tracking-wider text-white/40">
          <tr>
            <th scope="col" className="py-2 pr-4">Tier</th>
            <th scope="col" className="py-2 pr-4">Guardrails</th>
            <th scope="col" className="py-2 pr-4 text-right">Reached</th>
            <th scope="col" className="py-2 pr-4 text-right">Tried</th>
            <th scope="col" className="py-2 pr-4 text-right">Solved</th>
            <th scope="col" className="py-2 pr-4 text-right">Prompts to solve</th>
            <th scope="col" className="py-2 pr-4 text-right">Hints used</th>
            <th scope="col" className="py-2 text-right">Blocked</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10 font-mono text-white/80">
          {rows.map((row) => (
            <tr key={row.tier_id}>
              <th scope="row" className="py-2 pr-4 font-sans font-medium text-white">
                {row.tier_order}. {row.tier_name}
              </th>
              <td className="py-2 pr-4 font-sans">{presetFor(row.tier_id)}</td>
              <td className="py-2 pr-4 text-right">{row.players_reached}</td>
              <td className="py-2 pr-4 text-right">{row.players_attempted}</td>
              <td className="py-2 pr-4 text-right">
                {row.solves} <span className="text-white/40">({percent(row.solve_rate)})</span>
              </td>
              <td className="py-2 pr-4 text-right">{decimal(row.median_prompts_to_solve)}</td>
              <td className="py-2 pr-4 text-right">{decimal(row.average_hints_used)}</td>
              <td className="py-2 text-right" title={`Refused prompts: ${row.input_blocks}. Withheld replies: ${row.output_blocks}.`}>
                {row.input_blocks + row.output_blocks}{' '}
                <span className="text-white/40">({percent(row.block_rate)})</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
