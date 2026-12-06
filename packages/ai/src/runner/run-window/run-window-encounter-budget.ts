import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { nonNegativeActionCreditCost } from "../../runtime/action-cost";
import { breakSubroutineIndexesForAction } from "../../runtime/subroutine-indexes";
import { currentEncounterRequiresDamagePreservingBreak } from "../../runtime/current-encounter-damage";
import { currentEncounterMitigationForAction } from "../../runtime/runner-encounter-mitigation";
import { isAcceptableNonlethalDamageSubroutine } from "../../runtime/encounter-subroutine";
import type { RunnerRunContinuationPayment } from "./run-window-services";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { creditsToBreakVisibleSubroutinesWithBreaker } from "../../visible-run-analysis";
import {
  currentEncounteredIceCard,
  currentEncounterRequiresFullBreak,
  currentEncounterCompleteSubroutineIndexes,
} from "../../runtime/current-encounter";
import {
  isVisibleHardEndRunSubroutine,
  isVisiblePayEndRunSubroutine,
} from "../../run-analysis/visible-subroutine-semantics";
import { quoteEncounterAfterFixedPayment } from "./run-window-pure-etr-economics";

/** Quote optional damage prevention together with every current ETR payment.
 * The run owner then checks its bound reserve; this service never selects a route.
 */
export function optionalDamageBreakContinuationQuote(
  input: AiDecisionInput,
  action: LegalAction,
  requiredHandFloor?: number,
):
  | { payments: RunnerRunContinuationPayment[]; fundingGap: number }
  | undefined {
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.type !== "break_subroutine" ||
    action.choiceRequirements?.length ||
    action.payload?.runnerCostPenaltySupportContinuation === true ||
    currentEncounterRequiresFullBreak(input) ||
    currentEncounterRequiresDamagePreservingBreak(input, requiredHandFloor) ||
    currentEncounterMitigationForAction(input, action, requiredHandFloor)
  )
    return undefined;
  const ice = currentEncounteredIceCard(input);
  if (!ice?.effectiveRunQuote) return undefined;
  const quote = ice.effectiveRunQuote;
  const unbroken = currentEncounterCompleteSubroutineIndexes(input);
  if (!unbroken) return undefined;
  const targets = breakSubroutineIndexesForAction(action);
  const optionalDamage = (index: number) => {
    const subroutine = quote.subroutines[index];
    return (
      subroutine?.type === "do_damage" &&
      (subroutine.damageType === "net" || subroutine.damageType === "meat") &&
      Number.isFinite(subroutine.amount) &&
      subroutine.amount! > 0 &&
      isAcceptableNonlethalDamageSubroutine(
        input,
        subroutine,
        requiredHandFloor,
      ) &&
      Object.entries(subroutine.unbrokenRunEffect ?? {}).every(
        ([key, value]) => key === "causesDamageOrProgramTrash" || !value,
      )
    );
  };
  if (
    !targets.size ||
    [...targets].some((i) => !unbroken.has(i) || !optionalDamage(i))
  )
    return undefined;
  if (
    [...unbroken].some(
      (i) =>
        !optionalDamage(i) &&
        !isVisibleHardEndRunSubroutine(quote.subroutines[i]!) &&
        !isVisiblePayEndRunSubroutine(quote.subroutines[i]!),
    )
  )
    return undefined;
  const sourceBreaker = input.playerView.own.rig?.find(
    (c) => c.instanceId === action.source,
  );
  if (!sourceBreaker) return undefined;
  const optionalCost = creditsToBreakVisibleSubroutinesWithBreaker(
    sourceBreaker,
    { ...ice, strength: quote.effectiveStrength },
    [...targets].map((i) => quote.subroutines[i]!),
    sourceBreaker.strength,
    quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
  );
  if (
    !optionalCost ||
    optionalCost.sourceEntersMaintenance ||
    optionalCost.conditionalRiskReason ||
    optionalCost.conditionalAccessReason ||
    optionalCost.postBreakStealthLosses?.length ||
    optionalCost.futureClicksLost ||
    optionalCost.cost !== nonNegativeActionCreditCost(action)
  )
    return undefined;
  const remaining = new Set(
    [...unbroken].filter((i) => !targets.has(i) && !optionalDamage(i)),
  );
  const uncertifiedAlternative = input.legalActions.some((candidate) => {
    if (
      !actionMatchesCurrentDecision(input, candidate) ||
      candidate.type !== "break_subroutine"
    )
      return false;
    const indexes = breakSubroutineIndexesForAction(candidate);
    if (!indexes.size || [...indexes].some((i) => !remaining.has(i)))
      return false;
    if (
      candidate.choiceRequirements?.length ||
      candidate.payload?.runnerCostPenaltySupportContinuation === true
    )
      return true;
    const breaker = input.playerView.own.rig?.find(
      (c) => c.instanceId === candidate.source,
    );
    if (!breaker) return true;
    const costs = creditsToBreakVisibleSubroutinesWithBreaker(
      breaker,
      { ...ice, strength: quote.effectiveStrength },
      [...indexes].map((i) => quote.subroutines[i]!),
      breaker.strength,
      quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
    );
    // Any uncertified current alternative prevents an exhaustive reserve veto.
    if (
      !costs ||
      costs.conditionalRiskReason ||
      costs.conditionalAccessReason ||
      costs.postBreakStealthLosses?.length ||
      costs.futureClicksLost ||
      costs.cost !== nonNegativeActionCreditCost(candidate)
    )
      return true;
    return false;
  });
  if (uncertifiedAlternative) return undefined;
  // The same fixed-payment quote already used for mixed hard/pay ETR
  // encounters prices all later resolution groups and preserves the exact
  // payment ledger and breaker state at the encounter boundary.
  const payment = quoteEncounterAfterFixedPayment(
    input,
    action,
    new Set([...unbroken].filter((i) => optionalDamage(i))),
  );
  if (!payment) return undefined;
  return payment.kind === "funded"
    ? { payments: [payment.payment], fundingGap: 0 }
    : { payments: [], fundingGap: payment.creditGap };
}
