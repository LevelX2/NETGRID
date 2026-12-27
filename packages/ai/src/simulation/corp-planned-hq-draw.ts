import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import type { rankCorpPlans } from "./corp-plan-ranking";

// C3, simulator only. A draw stops what the planner can know. If both
// plans intend that draw, a suffix made entirely of basic money cannot
// establish a durable HQ advantage. Keep the prior choice, never price or
// execute the unobserved draw.
export function unconfirmedHqCover(
  ranked: ReturnType<typeof rankCorpPlans>,
  reference: number,
  options: CorpStrategicInput["alternatives"],
  entries: readonly { binding: { need: string | null } }[],
) {
  if (ranked.reason !== "change" || ranked.tieBreak) return false;
  const leader = ranked.leaders[0]!;
  const prior = ranked.rows.find((r) => r.index === reference)!;
  const winner = ranked.rows.find((r) => r.index === leader)!;
  const a = options[reference]!,
    b = options[leader]!;
  if (
    a.funding?.kind !== "income" ||
    b.funding?.kind !== "remaining_capacity" ||
    a.funding.gain <= b.funding.gain ||
    a.forecast.steps[0]?.use !== "play_operation" ||
    b.forecast.steps[0]?.use !== "gain_credit"
  )
    return false;
  for (const i of [reference, leader]) {
    const o = options[i]!,
      end = o.outlook;
    if (
      o.role !== "economy" ||
      o.provider !== "economy" ||
      entries[i]!.binding.need !== null ||
      o.forecast.reserve ||
      o.forecast.steps[1]?.use !== "draw_card" ||
      !end ||
      end.limited ||
      end.stop !== "turn_complete" ||
      end.steps.length < 2 ||
      end.steps.some(
        (step, k) => k > 0 && (step.type !== "gain_credit" || step.financed),
      ) ||
      !end.after.attack ||
      end.after.attack.hq <= 0
    )
      return false;
  }
  const left = a.outlook!.after,
    right = b.outlook!.after;
  const { exposure: x, ...before } = prior.components,
    { exposure: y, ...after } = winner.components;
  return (
    left.free > right.free &&
    left.attack!.rez === right.attack!.rez &&
    prior.attack.maximum === winner.attack.maximum &&
    prior.attack.terminal === winner.attack.terminal &&
    prior.attack.exposure > winner.attack.exposure &&
    y > x &&
    Object.keys({ ...before, ...after }).every(
      (k) =>
        before[k as keyof typeof before] === after[k as keyof typeof after],
    )
  );
}
