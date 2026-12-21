import { exactBasicLiquidCreditCandidate } from "../../actions/action-candidate-facts";
import { runnerRecycleDrawProjectionStatus } from "../../actions/action-economy-projection";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { runnerTurnLiquidityCandidateIsMaterializable } from "../../plans/runner-funding-candidates";
import { runnerStrategicExchangeKinds } from "../../runtime/runner-strategic-exchange";
import {
  runnerVisibleSearchCoverageNeed,
  visibleCardCoversRequiredCoverage,
} from "../rig-coverage/runner-search-coverage-need";
import type { CardContext } from "./runner-hand-development-internal-types";
import type { EvaluateRunnerHandDevelopmentParams } from "./runner-hand-development-types";
import { visibleOrRuntimeNumber } from "./runner-persistent-install-evaluation";

/** A generic shuffle can strand both a ready payout and a held ICE answer. */
export function shouldDeferGenericRecycling(
  params: EvaluateRunnerHandDevelopmentParams,
  context: CardContext,
): boolean {
  const action = context.legalAction;
  if (action?.type !== "play_event") return false;
  const source = context.matchingCandidates.find(
    (c) => c.actionId === action.actionId,
  );
  if (!source) return false;
  const recycle = runnerRecycleDrawProjectionStatus(source, action);
  if (recycle.status !== "guaranteed") return false;
  const { stackBefore, netStackDelta, netHandDelta } = recycle.projection;
  if (stackBefore + netStackDelta === 0) return false;

  const own = params.input.playerView.own;
  // Spending an excess card on a free fixed payout first leaves the recycle
  // available. The next decision owns whether to shuffle the resulting heap.
  if (
    netHandDelta < 0 &&
    source.costProfile.clickCost === 1 &&
    own.clicks >= 2 &&
    params.actionCandidates?.some(
      (c) =>
        c.actionType === "play_event" &&
        c.sourceCardInstanceId !== action.source &&
        c.stateVersion === action.expiresAtStateVersion &&
        own.gripOrHq.some(
          (card) => card.instanceId === c.sourceCardInstanceId,
        ) &&
        runnerTurnLiquidityCandidateIsMaterializable(c) &&
        typeof c.economyProjection?.netLiquidCreditGain === "number" &&
        c.economyProjection.netLiquidCreditGain > 1 &&
        runnerStrategicExchangeKinds(c).length === 0 &&
        params.input.legalActions.some(
          (a) =>
            a.actionId === c.actionId &&
            a.source === c.sourceCardInstanceId &&
            actionMatchesCurrentDecision(params.input, a),
        ),
    )
  )
    return true;

  const need = runnerVisibleSearchCoverageNeed(params.input);
  const memory = context.memoryAvailable;
  if (!need || memory === undefined) return false;
  // This is a saving horizon, not a promise of an install action this turn.
  const budget =
    own.credits +
    (params.actionCandidates?.some(exactBasicLiquidCreditCandidate)
      ? own.clicks
      : 0);
  return own.gripOrHq.some((card) => {
    if (
      card.type !== "program" ||
      !visibleCardCoversRequiredCoverage(card, need.requiredCoverage)
    )
      return false;
    const credits = visibleOrRuntimeNumber(card, "installCost");
    const mu = visibleOrRuntimeNumber(card, "memoryCost");
    return (
      credits !== undefined &&
      credits <= budget &&
      mu !== undefined &&
      mu <= memory
    );
  });
}
