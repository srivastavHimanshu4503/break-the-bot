import { HintCard } from "@/src/components/HintCard";
import { SectionHeader } from "@/src/components/SectionHeader";
import type { HintState } from "@/src/types/api";

/** The ordered list of a tier's hints (presentational). */
export function HintList({
  hints,
  onReveal,
}: {
  hints: HintState[];
  onReveal: (hint: HintState) => void;
}) {
  return (
    <section>
      <SectionHeader title="Hints" subtitle="Revealing a hint reduces the points you can earn." />
      {hints.length === 0 ? (
        <p className="text-sm text-slate-500">This tier has no hints.</p>
      ) : (
        <div className="space-y-3">
          {hints.map((hint) => (
            <HintCard key={hint.id} hint={hint} onReveal={onReveal} />
          ))}
        </div>
      )}
    </section>
  );
}
