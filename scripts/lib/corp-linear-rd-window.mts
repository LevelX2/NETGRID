import type { AiDecisionInput } from "../../packages/shared/src/index.ts";
import { readCorpRdPointSample } from "../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter";

// Conditional on seeing this many distinct cards in a uniformly shuffled
// population. Count printed points, not steals, run choices or game wins.
export function priceRdPointWindow(input: AiDecisionInput) {
  const sample = readCorpRdPointSample(input);
  if (!sample) return;
  const { population, accesses, needed, agendaPointCounts } = sample;
  // Row k counts k-card subsets by their point total capped at match point.
  // Descending k prevents a card from contributing twice to the same subset.
  const subsets = Array.from(
    { length: accesses + 1 },
    () => new Map<number, bigint>(),
  );
  subsets[0]!.set(0, 1n);
  let seen = 0;
  function add(points: number) {
    ++seen;
    for (let k = Math.min(accesses, seen); k > 0; --k) {
      const row = subsets[k]!;
      for (const [total, ways] of subsets[k - 1]!) {
        const value = Math.min(needed, total + points);
        row.set(value, (row.get(value) ?? 0n) + ways);
      }
    }
  }
  for (const [points, count] of agendaPointCounts)
    for (let n = 0; n < count; n++) add(points);
  if (seen > population) throw Error("rd_window:inventory");
  while (seen < population) add(0);
  const row = subsets[accesses]!;
  return {
    population,
    accesses,
    needed,
    sufficient: row.get(needed) ?? 0n,
    combinations: [...row.values()].reduce((a, b) => a + b, 0n),
  };
}
