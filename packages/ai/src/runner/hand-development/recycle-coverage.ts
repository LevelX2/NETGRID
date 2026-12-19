import { exactBasicLiquidCreditCandidate } from "../../actions/action-candidate-facts";
import { runnerRecycleDrawProjectionStatus } from "../../actions/action-economy-projection";
import {
  runnerVisibleSearchCoverageNeed,
  visibleCardCoversRequiredCoverage,
} from "../rig-coverage/runner-search-coverage-need";
import type { CardContext } from "./runner-hand-development-internal-types";
import type { EvaluateRunnerHandDevelopmentParams } from "./runner-hand-development-types";
import { visibleOrRuntimeNumber } from "./runner-persistent-install-evaluation";

/** Generic draw setup cannot count a held answer as retained after a shuffle. */
export function recyclingRisksFundableCoverage(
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
  const { stackBefore, netStackDelta } = recycle.projection;
  if (stackBefore + netStackDelta === 0) return false;

  const need = runnerVisibleSearchCoverageNeed(params.input);
  const memory = context.memoryAvailable;
  if (!need || memory === undefined) return false;
  const own = params.input.playerView.own;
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
