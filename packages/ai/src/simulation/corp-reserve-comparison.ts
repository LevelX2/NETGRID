import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import type { CorpDecisionObservation } from "../plans/corp-decision-observation";
import type { explainCorpStrategy } from "../plans/corp-strategy-evaluation";
import { reserveShortfallCost } from "../plans/corp-position-value";

function compareRates(rows: { increase: number }[], baseline: number[]) {
  return [reserveShortfallCost, 2, 1, 0].map((rate) => {
    const values = rows.map(
      (r, i) => baseline[i]! + (reserveShortfallCost - rate) * r.increase,
    );
    const max = Math.max(...values);
    return {
      rate,
      values,
      leaders: values.flatMap((v, i) => (v === max ? [i] : [])),
    };
  });
}

function reserveBudget(input: CorpStrategicInput, before: number) {
  const target = input.context.intent.reserve;
  const required = target.kind === "credits" ? target.required : 0;
  if (
    !Number.isSafeInteger(required) ||
    required < 0 ||
    !Number.isSafeInteger(before)
  )
    throw Error("corp_reserve:invalid_budget");
  return { required, gap: (free: number) => Math.max(0, required - free) };
}

// Within a first offer the search compares position values, before
// abilities, any external evaluator and the central tie rules. Equal
// measured endings retain their visit order. This can be observed even
// if a different offer prevents a comparison of the whole portfolio.
export function compareSearchEndings(
  input: CorpStrategicInput,
  root: NonNullable<CorpStrategicInput["alternatives"][number]["outlook"]>,
  previews: CorpDecisionObservation["previews"],
) {
  if (!input.portfolio || root.limited || root.stop !== "turn_complete")
    return null;
  const measured = previews.filter(
    (p) => p.stop === "turn_complete" && p.position?.after.attack,
  );
  if (
    measured.length < 2 ||
    previews.some((p) => p.stop === "game_over") ||
    measured.some(
      (p) =>
        p.position!.after.window !== "measured" || p.position!.after.free < 0,
    )
  )
    return null;
  const before = root.before.free;
  const { required, gap } = reserveBudget(input, before);
  const rows = measured.map((p) => {
    const { free, attack } = p.position!.after;
    if (
      !Number.isSafeInteger(free) ||
      p.value === null ||
      !Number.isFinite(p.value)
    )
      throw Error("corp_reserve:invalid_ending");
    return {
      path: p.path,
      followUps: p.followUps,
      free,
      rez: attack!.rez,
      increase: gap(free) - gap(before),
    };
  });
  const trials = compareRates(
    rows,
    measured.map((p) => p.value!),
  );
  const retained = trials[0]!.leaders[0]!;
  const chosen = measured[retained]!;
  if (
    previews.filter((p) => p.preferred).at(-1) !== chosen ||
    JSON.stringify(chosen.path) !==
      JSON.stringify(root.steps.map((s) => s.type)) ||
    JSON.stringify(chosen.position!.after) !== JSON.stringify(root.after)
  )
    throw Error("corp_reserve:search_binding");
  return { required, before, rows, retained, trials };
}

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
  const before = alternatives[0]!.outlook!.before.free;
  const { required, gap } = reserveBudget(input, before);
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
  const trials = compareRates(
    rows,
    scores.map((s) => s.value),
  );
  return {
    strategy: context.intent.active,
    required,
    before,
    gapBefore: gap(before),
    rows,
    trials,
  };
}
