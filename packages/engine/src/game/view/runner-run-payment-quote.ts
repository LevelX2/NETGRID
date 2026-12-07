import type {
  ChoiceOption,
  ChoiceRequest,
  GameState,
  PlayerView,
  RunnerRunPaymentQuote,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  spendRunnerRunCredits,
  runDurationPaymentHost,
} from "../run/run-duration-payment";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { getLegalActions } from "../legal-actions";

export function runnerRunPaymentOptionQuote(
  state: GameState,
  choice: ChoiceRequest,
  option: ChoiceOption,
  view: PlayerView,
): RunnerRunPaymentQuote | undefined {
  if (
    view.side !== "runner" ||
    choice.side !== "runner" ||
    choice.source !== "successful_run.tag_toll" ||
    option.id !== "pay"
  )
    return;
  const run = state.run,
    toll = run?.successfulRunTagTolls?.[0];
  if (
    !run ||
    !toll ||
    state.pendingChoice !== choice ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== toll.sourceCardId ||
    option.metadata?.creditCost !== toll.creditCost
  )
    throw Error("runner_run_payment_quote_binding_invalid");
  const binding = {
    schemaVersion: 1 as const,
    context: "after_run_payment_before_effects" as const,
    stateVersion: state.stateVersion,
    runId: run.runId,
    choiceId: choice.choiceId,
    optionId: option.id,
    amount: toll.creditCost,
  };
  if (state.runnerCostPenaltySupportWindow)
    return { ...binding, complete: false, reason: "payment_support_response" };
  const projected = cloneGameStateForAction(state);
  const offered = getLegalActions(state, "runner").find(
    (action) =>
      action.type === "resolve_choice" &&
      action.payload?.choiceId === choice.choiceId,
  );
  if (!offered) throw Error("runner_run_payment_quote_action_missing");
  const action = structuredClone(offered);
  const paid = spendRunnerRunCredits(
    runDurationPaymentHost(projected),
    toll.creditCost,
    undefined,
    action,
  );
  if (paid.paid !== true)
    return { ...binding, complete: false, reason: "payment_support_response" };
  const payment = {
    normalCreditsSpent: paid.normalCreditsSpent!,
    hostedCreditsSpent: paid.hostedCreditsSpent!,
    recurringCreditsSpent: paid.recurringCreditsSpent!,
    badPublicityCreditsSpent: paid.badPublicityCreditsSpent!,
    temporaryRunCreditsSpent: paid.temporaryRunCreditsSpent!,
  };
  if (
    Object.values(payment).some((v) => !Number.isSafeInteger(v) || v < 0) ||
    payment.recurringCreditsSpent > payment.hostedCreditsSpent ||
    payment.normalCreditsSpent +
      payment.hostedCreditsSpent +
      payment.badPublicityCreditsSpent +
      payment.temporaryRunCreditsSpent !==
      toll.creditCost
  )
    throw Error("runner_run_payment_quote_parts_invalid");
  return {
    ...binding,
    complete: true,
    payment,
    after: visibleRunnerRunContinuationBoard(projected),
  };
}
