import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import type { explainCorpStrategy } from "../plans/corp-strategy-evaluation";
import { reserveShortfallCost } from "../plans/corp-position-value";

// Fixed endpoints only. Do not select, reorder, change a runner window or
// give an unknown branch a value. Positive change means a growing gap.
export function compareReserveCharges(
  input: CorpStrategicInput,
  scores: ReturnType<typeof explainCorpStrategy>,
) {
  const { alternatives, context } = input;
  if (!input.portfolio || !alternatives.some((o) => o.outlook)) return null;
  if (
    scores.length !== alternatives.length ||
    alternatives.some((o) => !o.outlook)
  )
    throw Error("corp_reserve:missing_score_or_outlook");
  if (
    alternatives.some(
      ({ outlook: o }) =>
        o!.limited ||
        o!.stop !== "turn_complete" ||
        o!.after.window !== "measured" ||
        !o!.after.attack ||
        o!.after.free < 0,
    )
  )
    return null;
  const target = context.intent.reserve;
  const required = target.kind === "credits" ? target.required : 0;
  const before = alternatives[0]!.outlook!.before.free;
  if (
    !Number.isSafeInteger(required) ||
    required < 0 ||
    !Number.isSafeInteger(before)
  )
    throw Error("corp_reserve:invalid_budget");
  const gap = (free: number) => Math.max(0, required - free);
  const rows = alternatives.map(({ outlook }, i) => {
    const { free, attack } = outlook!.after;
    if (outlook!.before.free !== before || !Number.isSafeInteger(free))
      throw Error("corp_reserve:inconsistent_projection");
    const increase = gap(free) - gap(before);
    const penalty = -reserveShortfallCost * increase;
    const score = scores[i]!;
    if (
      !Number.isFinite(score.value) ||
      Object.values(score.components).reduce((a, b) => a + b, 0) !== score.value
    )
      throw Error("corp_reserve:score_total");
    return {
      free,
      rez: attack!.rez,
      gap: gap(free),
      increase,
      penalty,
      otherFunding: score.components.funding - penalty,
    };
  });
  const trials = [reserveShortfallCost, 2, 1, 0].map((rate) => {
    const values = rows.map(
      (r, i) => scores[i]!.value + (reserveShortfallCost - rate) * r.increase,
    );
    const max = Math.max(...values);
    return {
      rate,
      values,
      leaders: values.flatMap((v, i) => (v === max ? [i] : [])),
    };
  });
  return {
    strategy: context.intent.active,
    required,
    before,
    gapBefore: gap(before),
    rows,
    trials,
  };
}
