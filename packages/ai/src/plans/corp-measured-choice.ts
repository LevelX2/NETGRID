import type { CorpStrategicInput } from "./corp-strategy-choice";
import { explainCorpStrategy } from "./corp-strategy-evaluation";

// Keep the original slots and the full context, including features computed
// in the presence of the open offers. No fresh search or tie rule.
export function compareMeasuredEndings(
  input: CorpStrategicInput,
  reference: number,
) {
  const group = input.alternatives;
  if (!input.portfolio || !group.some((o) => o.outlook)) return null;
  if (!group[reference] || group.some((o) => !o.outlook))
    throw Error("corp_explanation:missing_outlook");
  const measured = group.flatMap(({ outlook: p }, index) =>
    p!.stop === "game_over" || (p!.stop === "turn_complete" && p!.after.attack)
      ? [index]
      : [],
  );
  if (measured.length < 2 || measured.length === group.length) return null;
  const subset = measured.map((i) => group[i]!);
  const first = subset[0]!.outlook!;
  const excluded = group.flatMap((_, i) => (measured.includes(i) ? [] : [i]));
  const metadata = {
    measured,
    excluded,
    referenceCovered: measured.includes(reference),
  };
  const stopped = (
    reason: "budget" | "terminal_in_subset" | "reserve_gap",
  ) => ({ ...metadata, reason, scores: null });
  if (group.some((o) => o.outlook!.limited)) return stopped("budget");
  if (subset.some((o) => o.outlook!.stop === "game_over"))
    return stopped("terminal_in_subset");
  if (subset.some((o) => o.outlook!.after.free < 0))
    return stopped("reserve_gap");
  if (
    group.some(
      ({ outlook: p }) =>
        p!.goalPressure !== first.goalPressure ||
        p!.earlyDefense !== first.earlyDefense ||
        JSON.stringify(p!.before) !== JSON.stringify(first.before),
    )
  )
    throw Error("corp_explanation:inconsistent_context");
  if (subset.some((o) => o.outlook!.after.window !== "measured"))
    throw Error("corp_explanation:inconsistent_horizon");
  const scores = explainCorpStrategy({ ...input, alternatives: subset }).map(
    ({ value, components }, i) => {
      if (
        !Number.isFinite(value) ||
        Object.values(components).reduce((a, b) => a + b, 0) !== value
      )
        throw Error("corp_explanation:subset_total");
      return { option: measured[i]!, value, components };
    },
  );
  const high = Math.max(...scores.map((s) => s.value));
  const low = Math.min(...scores.map((s) => s.value));
  const base = scores.find((s) => s.option === reference);
  return {
    ...metadata,
    reason: null,
    scores,
    spread: high - low,
    referenceGap: base ? high - base.value : null,
    leaders: scores.filter((s) => s.value === high).map((s) => s.option),
  };
}

export type MeasuredTrial = {
  from: number;
  target: number | null;
  reason:
    | "not_mixed"
    | "budget"
    | "terminal_in_subset"
    | "reserve_gap"
    | "open_reference"
    | "tied_best"
    | "reference_best"
    | "pending_order"
    | "same_action"
    | "changed";
};

// Simulator only. A single strict preference inside the known subset never
// assigns a score to an unresolved offer. Keep the ordinary full comparison.
export function measuredTrial(
  subset: ReturnType<typeof compareMeasuredEndings>,
  reference: number,
  incumbent: number,
  values: readonly number[],
  actions: readonly string[],
  pending: boolean,
): MeasuredTrial {
  const keep = (
    reason: Exclude<MeasuredTrial["reason"], "changed">,
  ): MeasuredTrial => ({ from: incumbent, target: null, reason });
  if (!subset) return keep("not_mixed");
  if (
    actions.length !== values.length ||
    !actions[reference] ||
    incumbent !== reference ||
    values.some((value) => value !== 0)
  )
    throw Error("corp_measured:unexpected_reference");
  if (subset.reason !== null) return keep(subset.reason);
  if (!subset.referenceCovered) return keep("open_reference");
  if (pending) return keep("pending_order");
  if (subset.referenceGap === null || subset.referenceGap <= 0)
    return keep("reference_best");
  if (subset.leaders.length !== 1) return keep("tied_best");
  const target = subset.leaders[0]!;
  if (!actions[target] || target === reference)
    throw Error("corp_measured:missing_challenger");
  if (actions[reference] === actions[target]) return keep("same_action");
  return { from: incumbent, target, reason: "changed" };
}
