import { bindChoiceSource } from "@netgrid/shared";
import type {
  GameState,
  LegalAction,
  PlayerView,
  VisibleTraceState,
} from "@netgrid/shared";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { legalActionsFor } from "../legal-actions";
import { runnerInstalledCardIds } from "../state/card-server-lookup";

/** A revealed fixed-tag Trace can be compared only when both bids lead through
 * the same forced run ending. Costs and cleanup use native continuations. */
export function quoteRunnerTraceExit(
  state: GameState,
  view: PlayerView,
): VisibleTraceState["runnerExitBidQuote"] {
  const { trace, run, pendingChoice: choice } = state;
  const visible = view.trace;
  if (
    view.side !== "runner" ||
    visible?.profile !== "modern_open" ||
    !visible.bidsRevealed ||
    trace?.status !== "runner_bid" ||
    trace.traceId !== visible.traceId ||
    trace.successEffect.type !== "add_tag" ||
    trace.sourceRunId !== run?.runId ||
    !run ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== trace.sourceCardInstanceId ||
    !view.run?.encounteredIce?.effectiveRunQuote?.subroutines.some(
      (s) =>
        s.type === "end_the_run" ||
        (s.type === "end_the_run_if_last_passage_resolved" &&
          s.lastPassageCondition?.status === "met") ||
        s.type === "end_the_run_and_trash_source_at_end_of_turn" ||
        s.type === "end_the_run_and_runner_forgoes_next_action",
    ) ||
    state.runner.tags !== 0 ||
    state.runner.clicks === 0 ||
    choice?.side !== "runner" ||
    choice.kind !== "bid_amount" ||
    choice.source !== bindChoiceSource("trace", { traceId: trace.traceId }) ||
    choice.stateVersion !== state.stateVersion ||
    typeof visible.corpStrength !== "number" ||
    typeof visible.runnerLink !== "number"
  )
    return;
  const action = view.legalActions.find(
    (a) =>
      a.type === "resolve_choice" &&
      a.side === "runner" &&
      a.expiresAtStateVersion === state.stateVersion &&
      a.timingPoint === state.timingPoint &&
      a.choiceRequirements?.[0]?.choiceId === choice.choiceId,
  );
  if (!action) throw Error("runner_trace_exit_bid_action_missing");

  const offers = choice.options.filter(
    (option) =>
      option.selectable !== false &&
      action.choiceRequirements![0]!.optionIds.includes(option.id),
  );
  const takeTag = offers.find((option) => option.value === 0);
  const needed = visible.corpStrength - visible.runnerLink;
  const avoidTag = offers
    .filter(
      (option) =>
        typeof option.value === "number" &&
        needed > 0 &&
        option.value >= needed,
    )
    .sort((a, b) => Number(a.value) - Number(b.value))[0];
  if (!takeTag || !avoidTag) return;
  const losing = forcedExitAfterBid(state, action, choice.choiceId, takeTag.id);
  const winning = forcedExitAfterBid(
    state,
    action,
    choice.choiceId,
    avoidTag.id,
  );
  if (
    !losing ||
    !winning ||
    losing.runner.tags !== trace.successEffect.amount ||
    losing.runner.tags <= 0 ||
    winning.runner.tags !== 0 ||
    losing.runner.clicks !== winning.runner.clicks
  )
    return;

  let cleared = losing;
  for (let i = 0; i < losing.runner.tags; i++) {
    const cleanup = legalActionsFor(cleared, "runner").find(
      (a) => a.type === "remove_tag",
    );
    if (!cleanup) return;
    cleared = projectLegalActionForQuote(cleared, cleanup);
    if (
      installationQuotePrivateBoundaryCrossed(losing, cleared, "") ||
      cleared.pendingChoice ||
      cleared.winner
    )
      return;
  }
  if (
    cleared.runner.tags !== 0 ||
    !sameInstalledRunnerCards(state, cleared) ||
    !sameInstalledRunnerCards(state, winning)
  )
    return;
  const cleanupClicks = winning.runner.clicks - cleared.runner.clicks;
  const creditSavings = cleared.runner.credits - winning.runner.credits;
  if (cleanupClicks < 1 || creditSavings <= 0) return;
  return {
    stateVersion: state.stateVersion,
    traceId: trace.traceId,
    runId: run.runId,
    actionId: action.actionId,
    choiceId: choice.choiceId,
    takeTagOptionId: takeTag.id,
    avoidTagOptionId: avoidTag.id,
    cleanupClicks,
    creditSavings,
  };
}

function forcedExitAfterBid(
  state: GameState,
  action: LegalAction,
  choiceId: string,
  optionId: string,
) {
  const afterBid = projectLegalActionForQuote(state, action, {
    choiceId,
    selectedOptionIds: [optionId],
  });
  if (
    afterBid.pendingChoice ||
    afterBid.winner ||
    afterBid.activeSide !== "runner" ||
    afterBid.run?.runId !== state.run?.runId ||
    afterBid.run?.phase !== "encounter_ice" ||
    installationQuotePrivateBoundaryCrossed(state, afterBid, "")
  )
    return;
  const offered = legalActionsFor(afterBid, "runner");
  const continuation = offered.length === 1 ? offered[0] : undefined;
  if (
    continuation?.type !== "continue_run" ||
    continuation.payload?.encounterWillEndRun !== true
  )
    return;
  const afterExit = projectLegalActionForQuote(afterBid, continuation);
  if (
    afterExit.run ||
    afterExit.pendingChoice ||
    afterExit.winner ||
    afterExit.timingPoint !== "runner_action.main" ||
    installationQuotePrivateBoundaryCrossed(state, afterExit, "")
  )
    return;
  return afterExit;
}

function sameInstalledRunnerCards(before: GameState, after: GameState) {
  const ids = runnerInstalledCardIds(before);
  const remaining = runnerInstalledCardIds(after);
  return (
    ids.length === remaining.length && ids.every((id) => remaining.includes(id))
  );
}
