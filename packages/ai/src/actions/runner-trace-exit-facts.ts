import { isBoundChoiceSource } from "@netgrid/shared";
import type { AiPlayerView } from "@netgrid/shared";

export function sanitizeRunnerTraceExitQuote(view: AiPlayerView) {
  const quote = view.trace?.runnerExitBidQuote;
  if (!quote) return;
  const {
    stateVersion,
    traceId,
    runId,
    actionId,
    choiceId,
    takeTagOptionId,
    avoidTagOptionId,
    cleanupClicks,
    creditSavings,
  } = quote;
  const choice = view.pendingChoice;
  const action = view.legalActions.find(
    (offer) =>
      offer.actionId === actionId &&
      offer.type === "resolve_choice" &&
      offer.side === "runner" &&
      offer.expiresAtStateVersion === stateVersion &&
      offer.timingPoint === view.timingPoint,
  );
  const options = action?.choiceRequirements?.find(
    (req) => req.choiceId === choiceId,
  )?.optionIds;
  if (
    view.side !== "runner" ||
    view.trace?.phase !== "runner_bid" ||
    view.trace.profile !== "modern_open" ||
    !view.trace.bidsRevealed ||
    stateVersion !== view.stateVersion ||
    traceId !== view.trace.traceId ||
    runId !== view.run?.runId ||
    choice?.choiceId !== choiceId ||
    choice.kind !== "bid_amount" ||
    !isBoundChoiceSource(choice.source, "trace", { traceId }) ||
    !options?.includes(takeTagOptionId) ||
    !options.includes(avoidTagOptionId) ||
    takeTagOptionId === avoidTagOptionId ||
    !choice.options.some(
      (o) =>
        o.id === takeTagOptionId && o.value === 0 && o.selectable !== false,
    ) ||
    !choice.options.some(
      (o) =>
        o.id === avoidTagOptionId &&
        typeof o.value === "number" &&
        o.value > 0 &&
        o.selectable !== false,
    ) ||
    !Number.isSafeInteger(cleanupClicks) ||
    cleanupClicks < 1 ||
    !Number.isSafeInteger(creditSavings) ||
    creditSavings < 1
  )
    throw Error("invalid_runner_trace_exit_bid_quote");
  return {
    stateVersion,
    traceId,
    runId,
    actionId,
    choiceId,
    takeTagOptionId,
    avoidTagOptionId,
    cleanupClicks,
    creditSavings,
  };
}
