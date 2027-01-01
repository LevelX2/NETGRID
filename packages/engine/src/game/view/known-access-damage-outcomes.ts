import { sameOrder } from "../../mechanics/same-order";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";

/** A hand is unordered. Map every possible ordered damage discard to the actual
 * RNG slots and replay the same native transition. No sampled seed prediction
 * or hand identity is published; the caller retains all chance branches. */
export function knownAccessDamageOutcomes(
  before: GameState,
  sampled: GameState,
  execute: (state: GameState) => GameState | undefined,
  consumedHandInstanceIds: readonly string[] = [],
): GameState[] | undefined {
  const records = sampled.randomDrawRecords.slice(
    before.randomDrawRecords.length,
  );
  const consumed = new Set(consumedHandInstanceIds);
  const grip = before.runner.grip.filter((id) => !consumed.has(id));
  const removed = sampled.runner.heap.filter(
    (id) => grip.includes(id) && !sampled.runner.grip.includes(id),
  );
  if (
    !records.length ||
    records.some((r) => r.purpose[0] !== RandomPurposeCode.DamageSelection) ||
    removed.length !== records.length ||
    new Set(removed).size !== removed.length ||
    sampled.runner.grip.length + removed.length !== grip.length ||
    sampled.runner.stack.length !== before.runner.stack.length ||
    sampled.corp.rd.length !== before.corp.rd.length ||
    sampled.runner.grip.some((id) => !grip.includes(id))
  )
    return;
  const positions = removed.map((id) => grip.indexOf(id)),
    results: GameState[] = [];
  let unresolved = false;
  let visits = 0;
  function enumerate(selected: string[], remaining: string[]) {
    if (unresolved) return;
    if (++visits > 512) {
      unresolved = true;
      return;
    }
    if (selected.length === removed.length) {
      const nextGrip = new Array<string>(grip.length);
      selected.forEach((id, i) => {
        nextGrip[positions[i]!] = id;
      });
      let n = 0;
      for (let i = 0; i < nextGrip.length; i++)
        if (nextGrip[i] === undefined) nextGrip[i] = remaining[n++]!;
      const after = execute({
        ...before,
        runner: {
          ...before.runner,
          grip: before.runner.grip.map((id) =>
            consumed.has(id) ? id : nextGrip.shift()!,
          ),
        },
      });
      if (!after) {
        unresolved = true;
        return;
      }
      const draws = after.randomDrawRecords.slice(
        before.randomDrawRecords.length,
      );
      const actual = after.runner.heap.filter(
        (id) => grip.includes(id) && !after.runner.grip.includes(id),
      );
      if (
        !sameOrder(actual, selected) ||
        draws.length !== records.length ||
        draws.some(
          (d, i) =>
            JSON.stringify(d.purpose) !== JSON.stringify(records[i]!.purpose),
        )
      ) {
        unresolved = true;
        return;
      }
      results.push(after);
      return;
    }
    for (const id of remaining)
      enumerate(
        [...selected, id],
        remaining.filter((other) => other !== id),
      );
  }
  enumerate([], grip);
  return unresolved ? undefined : results;
}
