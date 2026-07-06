import { LockedTierCard } from "@/src/components/LockedTierCard";
import { TierCard } from "@/src/components/TierCard";
import type { ParticipantTier } from "@/src/types/api";

/**
 * Grid of unlocked tiers (presentational). The caller passes each tier's `solved` flag and
 * whether a trailing locked placeholder should show — this component only lays them out.
 */
export function TierGrid({
  items,
  showLocked,
}: {
  items: Array<{ tier: ParticipantTier; solved: boolean }>;
  showLocked: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {items.map(({ tier, solved }) => (
        <TierCard
          key={tier.id}
          order={tier.order}
          name={tier.name}
          basePoints={tier.base_points}
          solved={solved}
        />
      ))}
      {showLocked ? <LockedTierCard /> : null}
    </div>
  );
}
