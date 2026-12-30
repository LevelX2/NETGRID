import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CorpRunnerWindowRiskProjection,
  VisibleCard,
} from "@netgrid/shared";
import {
  assessBoundCorpRunnerWindowRisk,
  type AgendaRiskNotes,
} from "./corp-agenda-window-risk";
import type { RunEconomy, RunLine } from "./agenda-run-economy";

// Nominal gain if still active at the END of a successful run. In
// particular it cannot finance the access or the trash itself.
export function successfulRunIncome(rig: readonly VisibleCard[] | undefined) {
  if (!rig) return null;
  let amount = 0;
  for (const card of rig) {
    if (!card.known || !card.definitionId) return null;
    if (!card.rezzed) continue;
    const effect = planningCardByDefinitionId(card.definitionId)?.engine
      .uniqueDirectLongtail;
    if (effect?.kind === "successful_run_end_credit_resource")
      amount += effect.amount;
  }
  return amount;
}

function simpleBreach(line?: RunLine) {
  if (!line || line.steps.length !== 1) return;
  const step = line.steps[0]!;
  if (
    step.clicks === 1 &&
    !step.lost &&
    !step.lastRunOnly &&
    !step.consumed.length &&
    !step.disabled.length &&
    !step.pools &&
    step.runOnlySpent === 0
  )
    return step.cashSpent;
}

// Sensitivity analysis only. The same board, including ICE positions,
// is quoted again by Defense with just the outer activation withheld.
// The two-run arithmetic assumes unchanged break prices and a first
// access that does not alter the rig, balance, or ICE.
export function reviewOuterRez(
  input: AiDecisionInput,
  window: CorpRunnerWindowRiskProjection,
  paid: RunEconomy,
  outer: string,
  eligible: readonly string[] | undefined,
  income: number | null,
) {
  if (
    !window.complete ||
    paid.uncertain ||
    (eligible && !eligible.includes(outer))
  )
    return;
  const view = window.projectedView;
  const rd = view.servers.find((s) => s.id === "rd");
  if (!rd || rd.ice.length < 2 || rd.ice.at(-1)?.instanceId !== outer) return;
  const allowed = new Set(
    eligible ?? view.servers.flatMap((s) => s.ice.map((c) => c.instanceId)),
  );
  allowed.delete(outer);
  const notes: AgendaRiskNotes = new WeakMap();
  notes.economy = new WeakMap();
  const risk = assessBoundCorpRunnerWindowRisk(
    input,
    window,
    0,
    allowed,
    notes,
  );
  if (risk.knowledge !== "known")
    return { status: "unresolved" as const, reason: risk.reason };
  const skipped = notes.economy.get(risk);
  if (!skipped || skipped.uncertain) return;
  const now = simpleBreach(paid.directRd),
    later = simpleBreach(skipped.directRd);
  const plan = paid.directRd?.steps[0]?.rezPlan;
  const outerPayment = plan?.find((cost) => cost.source === outer);
  if (plan && !outerPayment) return;
  const inner = skipped.directRd?.steps[0]?.rezPlan;
  const sameInner =
    plan &&
    inner &&
    plan.length === inner.length + 1 &&
    inner.every((x) =>
      plan.some((y) => x.source === y.source && x.credits === y.credits),
    );
  const quote = {
    outer,
    ...(outerPayment ? { outerCredits: outerPayment.credits } : {}),
    reserveWithoutOuter: risk.jointRezCredits,
    maximumWithoutOuter: risk.maximumAccessiblePoints,
    exposureWithoutOuter: risk.conditionalPointExposure,
    ...(paid.directRd ? { withOuter: paid.directRd } : {}),
    ...(skipped.directRd ? { withoutOuter: skipped.directRd } : {}),
  };
  if (
    !sameInner ||
    income === null ||
    now === undefined ||
    later === undefined ||
    paid.twoClickCash === undefined ||
    paid.twoClickCash !== skipped.twoClickCash
  )
    return { ...quote, status: "single_window" as const };
  const available = paid.twoClickCash;
  const leavesSecond = (first: number) =>
    first <= available && available - first + income >= now;
  const immediate = leavesSecond(now),
    deferred = leavesSecond(later);
  return {
    ...quote,
    status: "fixed_prices" as const,
    available,
    now,
    later,
    secondIfImmediate: immediate,
    secondIfDeferred: deferred,
    effect:
      immediate === deferred
        ? ("same_repeat_access" as const)
        : deferred
          ? ("immediate_blocks_repeat" as const)
          : ("deferred_blocks_repeat" as const),
  };
}
