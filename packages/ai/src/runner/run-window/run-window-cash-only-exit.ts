import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import {
  isVisibleRunnerCreditLossSubroutine,
  visibleRunnerCreditLossAmount,
} from "../../run-analysis/visible-subroutine-semantics";
import {
  currentEncounterCompleteSubroutineIndexes,
  currentEncounteredIceCard,
} from "../../runtime/current-encounter";

/** Exact same-encounter exit. Other effects can change the value of mitigation. */
export function currentCashOnlyRunEndLoss(
  input: AiDecisionInput,
): number | undefined {
  const quote = currentEncounteredIceCard(input)?.effectiveRunQuote;
  const indexes = currentEncounterCompleteSubroutineIndexes(input);
  if (!quote || !indexes?.size) return undefined;
  const remaining = quote.subroutines.filter((_, index) => indexes.has(index));
  const stop = input.legalActions.find(
    (action) =>
      actionMatchesCurrentDecision(input, action) &&
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true &&
      action.payload.encounterWillEndRun === true &&
      action.payload.encounterSourceWillTrashAtEndOfTurn === false &&
      action.costs.length === 0 &&
      !action.choiceRequirements?.length &&
      action.encounterSubroutineIds?.length === remaining.length &&
      remaining.every(
        (sub, index) => action.encounterSubroutineIds![index] === sub.id,
      ),
  );
  if (!stop || remaining.at(-1)?.type !== "end_the_run") return undefined;
  const beforeStop = remaining.slice(0, -1);
  if (
    beforeStop.length === 0 ||
    beforeStop.some(
      (sub) =>
        !isVisibleRunnerCreditLossSubroutine(sub) || sub.unbrokenRunEffect,
    )
  )
    return undefined;
  return Math.min(
    input.playerView.own.credits,
    beforeStop.reduce(
      (sum, sub) => sum + visibleRunnerCreditLossAmount(sub),
      0,
    ),
  );
}
