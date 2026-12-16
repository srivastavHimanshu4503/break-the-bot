import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';

/** The tier detail and the player's progress, with what the page derives from them. */
export function useTierData(order: number) {
  const tierQuery = useQuery({
    queryKey: ['tier', order],
    queryFn: () => api.tier(order),
    enabled: Number.isFinite(order),
    retry: false,
  });
  const progressQuery = useQuery({ queryKey: ['progress'], queryFn: api.progress, retry: false });
  const tier = tierQuery.data;

  const isCompleted = tier?.completion
    ? true
    : progressQuery.data ? order < progressQuery.data.current_unlocked_tier : false;

  // Derived from the server snapshot (never copied into state by an effect).
  const potentialPoints = useMemo(() => {
    if (!tier) return 0;
    if (tier.completion) return tier.completion.awarded_points;
    const penalties = tier.hints.filter((h) => h.revealed).reduce((sum, h) => sum + h.penalty_points, 0);
    return Math.max(0, tier.base_points - penalties);
  }, [tier]);

  return { tierQuery, tier, isCompleted, potentialPoints };
}
