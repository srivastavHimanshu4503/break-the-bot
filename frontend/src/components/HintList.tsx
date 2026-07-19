import { HintCard } from "@/src/components/HintCard";
import { SectionHeader } from "@/src/components/SectionHeader";
import type { HintState } from "@/src/types/api";

/**
 * The ordered list of a tier's hints (presentational). Hints unlock sequentially: the first
 * unrevealed hint (by order) is Available; any unrevealed hint after it is Locked. This state
 * is derived purely from `order` + `revealed` (no new API data), and the backend enforces the
 * same rule authoritatively.
 */
export function HintList({
  hints,
  onReveal,
}: {
  hints: HintState[];
  onReveal: (hint: HintState) => void;
}) {
  const ordered = [...hints].sort((a, b) => a.order - b.order);
  // The first unrevealed hint's order is the boundary: unrevealed hints beyond it are locked.
  const firstUnrevealedOrder = ordered.find((h) => !h.revealed)?.order ?? null;

  return (
    <section>
      <SectionHeader title="Hints" subtitle="Revealing a hint reduces the points you can earn." />
      {ordered.length === 0 ? (
        <p className="text-sm text-subtle-foreground">This tier has no hints.</p>
      ) : (
        <div className="space-y-3">
          {ordered.map((hint) => {
            const locked =
              !hint.revealed &&
              firstUnrevealedOrder !== null &&
              hint.order > firstUnrevealedOrder;
            return <HintCard key={hint.id} hint={hint} locked={locked} onReveal={onReveal} />;
          })}
        </div>
      )}
    </section>
  );
}
