import {
  breakerStrengthAfterStrain,
  visibleBreakerEncounterQuote,
} from "@netgrid/engine";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { BreakAssessment } from "./visible-run-analysis-contracts";

/** Project a paid encounter boundary from the Engine's unspent strength debt.
 * The current encounter's pump and conditional bonus must already have expired. */
export function afterFullBreakWear(
  breaker: VisibleCard,
  amount: number,
): VisibleCard {
  const {
    strengthDebt,
    strengthDebtAfterEncounter: _expired,
    ...card
  } = breaker;
  const previous = card.counters?.strain ?? 0;
  if (
    !Number.isSafeInteger(card.strength) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    throw Error("invalid_full_break_source_strength");
  const unworn = card.strength! - (strengthDebt ?? 0) + previous;
  const strain = previous + amount;
  const strength = breakerStrengthAfterStrain(unworn, strain);
  const debt = strength + strain - unworn;
  return {
    ...card,
    counters: { ...card.counters, strain },
    strength,
    ...(debt > 0 ? { strengthDebt: debt } : {}),
    ...(card.strengthAfterEncounter !== undefined
      ? {
          strengthAfterEncounter: strength,
          ...(debt > 0 ? { strengthDebtAfterEncounter: debt } : {}),
        }
      : {}),
  };
}

/** A source must also own every already-paid index, including any earlier
 * action in the same encounter. An unbound index never certifies a full break. */
export function ownsPriorBreaks(
  input: AiDecisionInput,
  total: number,
  unbroken: ReadonlySet<number>,
  source: string,
) {
  const sources = input.playerView.run?.brokenSubroutineBreakerByIndex;
  for (let index = 0; index < total; index++)
    if (!unbroken.has(index) && sources?.[index] !== source) return false;
  return true;
}

/** For a fixed native action or a sequence of actions with one common source,
 * use the same encounter quote as the structural break assessment. */
export function fixedFullBreakWear(
  input: AiDecisionInput,
  ice: VisibleCard | undefined,
  unbroken: ReadonlySet<number>,
  source: string | null | undefined,
): Record<string, number> {
  if (
    !source ||
    !ice?.definitionId ||
    !ice.effectiveRunQuote ||
    !ownsPriorBreaks(
      input,
      ice.effectiveRunQuote.subroutines.length,
      unbroken,
      source,
    )
  )
    return {};
  const card = input.playerView.own.rig?.find((c) => c.instanceId === source);
  if (!card?.definitionId || card.strength === undefined || card.maintenance)
    return {};
  const quote = visibleBreakerEncounterQuote({
    breakerDefinitionId: card.definitionId,
    breakerInstanceId: source,
    breakerStrength: card.strength,
    ...(card.selectedSubtype ? { selectedSubtype: card.selectedSubtype } : {}),
    ...(card.selectedTargetCardId
      ? { selectedTargetCardId: card.selectedTargetCardId }
      : {}),
    ...(card.randomRunStrengthState
      ? { randomRunStrengthState: card.randomRunStrengthState }
      : {}),
    iceDefinitionId: ice.definitionId,
    iceInstanceId: ice.instanceId,
    iceGeometry: ice.effectiveRunQuote.iceGeometry,
    ...(ice.subtypes ? { iceSubtypes: ice.subtypes } : {}),
    subroutines: ice.effectiveRunQuote.subroutines,
  });
  return quote?.fullBreakSourceStrain
    ? { [source]: quote.fullBreakSourceStrain }
    : {};
}

export function sourceConsumptionCost(
  input: AiDecisionInput,
  rig: VisibleCard[],
  lost: number,
  futureWear?: Record<string, number>,
) {
  const wear =
    rig.reduce(
      (sum, c) =>
        sum +
        (c.counters?.strain ?? 0) -
        (input.playerView.own.rig?.find((b) => b.instanceId === c.instanceId)
          ?.counters?.strain ?? 0),
      0,
    ) + Object.values(futureWear ?? {}).reduce((sum, n) => sum + n, 0);
  const cost = lost + wear / (1 + wear) / 2;
  return cost / (1 + cost);
}

/** Group separately priced stops and hazards by the physical source.
 * Only the completed encounter changes the next ICE's baseline. */
export function applyPathWear(
  paid: readonly BreakAssessment[],
  count: number,
  rig: VisibleCard[],
  baselines: Map<string, number>,
  totals: Map<string, number>,
  requiredSource?: string | null,
) {
  const first = paid[0];
  if (!first?.wear || !count) return;
  const id = first.breakerInstanceId;
  if (
    (requiredSource !== undefined && requiredSource !== id) ||
    paid.some(
      (a) =>
        a.breakerInstanceId !== id || !a.wear || a.consumedPendingFreeBreak,
    ) ||
    paid.reduce((sum, a) => sum + a.wear!.broken, 0) !== count
  )
    return;
  const index = rig.findIndex((c) => c.instanceId === id);
  const before = rig[index];
  if (!before || before.maintenance || !baselines.has(id))
    throw Error("missing_full_break_source_baseline");
  const next = afterFullBreakWear(
    { ...before, strength: baselines.get(id)! },
    first.wear.amount,
  );
  rig[index] = next;
  baselines.set(id, next.strength!);
  totals.set(id, (totals.get(id) ?? 0) + first.wear.amount);
}
