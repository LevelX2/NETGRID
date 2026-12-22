import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import {
  currentEncounterCompleteSubroutineIndexes,
  currentEncounteredIceCard,
  currentEncounterRequiresFullBreak,
  currentEncounterUnbrokenSubroutineIndexes,
} from "../runtime/current-encounter";
import { nonNegativeActionCreditCost } from "../runtime/action-cost";
import { parseSubroutineIndexes } from "../runtime/subroutine-indexes";
import {
  isVisibleHardEndRunSubroutine,
  isVisiblePayEndRunSubroutine,
} from "../run-analysis/visible-subroutine-semantics";

/** Bind the exact current Engine toll, independent of how a plan values the
 * rest of the run. The next group and the full remaining encounter differ. */
export function currentPayOrEndRunEncounterFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (
    input.side !== "runner" ||
    action.type !== "continue_run" ||
    action.timingPoint !== "run.encounter_ice" ||
    !actionMatchesCurrentDecision(input, action) ||
    input.playerView.run?.phase !== "encounter_ice" ||
    action.payload?.encounterContinue !== true ||
    action.payload.encounterWillEndRun !== false ||
    action.payload.runnerCostPenaltySupportContinuation === true ||
    action.choiceRequirements?.length ||
    currentEncounterRequiresFullBreak(input)
  )
    return undefined;
  const ice = currentEncounteredIceCard(input);
  const quote = ice?.effectiveRunQuote;
  if (!quote) return undefined;
  const full = currentEncounterCompleteSubroutineIndexes(input);
  if (!full?.size) return undefined;
  const next = currentEncounterUnbrokenSubroutineIndexes(input);
  const indexes = parseSubroutineIndexes(action.payOrEndRunSubroutineIndexes);
  const remaining = quote.subroutines.filter((_, index) => full.has(index));
  const immediate = quote.subroutines.filter((_, index) => next.has(index));
  if (
    remaining.some(
      (s) =>
        !isVisibleHardEndRunSubroutine(s) && !isVisiblePayEndRunSubroutine(s),
    ) ||
    immediate.some((s) => !isVisiblePayEndRunSubroutine(s)) ||
    indexes.size !== next.size ||
    [...next]
      .sort((a, b) => a - b)
      .some(
        (index, position) =>
          action.payOrEndRunSubroutineIndexes?.[position] !== index,
      ) ||
    action.payload.unbrokenSubroutineCount !== next.size ||
    Number(action.payload.payOrTrashProgramSubroutinePayment ?? 0) !== 0
  )
    return undefined;
  const encounterCost = remaining.reduce((sum, s) => sum + (s.amount ?? 0), 0);
  const currentCost = immediate.reduce((sum, s) => sum + (s.amount ?? 0), 0);
  if (
    !Number.isSafeInteger(encounterCost) ||
    encounterCost <= 0 ||
    action.payload.payOrEndRunSubroutinePayment !== currentCost ||
    nonNegativeActionCreditCost(action) !== currentCost
  )
    return undefined;
  return {
    encounterCost,
    currentCost,
    hasLaterHardEndRun: remaining.some(isVisibleHardEndRunSubroutine),
    currentSubroutineIndexes: next,
  };
}
