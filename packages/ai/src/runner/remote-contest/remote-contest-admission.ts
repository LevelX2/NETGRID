import { type AiDecisionInput } from "@netgrid/shared";
import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import type { RunnerEconomyPosture } from "../../runner-run-target-evaluation";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { exactBasicLiquidCreditCandidate } from "../../actions/action-candidate-facts";
import {
  runnerHasCurrentBasicProbeAction,
  runnerObservedFreeStopEventId,
} from "../../run-analysis/runner-free-stop-observation";
import {
  mergedPublicHistory,
  serverIdFromEvent,
} from "../../public-event-history";
import { runnerCoverageGapIsTerminalRemoteThreat } from "../rig-coverage/coverage-support";
import {
  runnerDamageThreatAssessment,
  type RunnerDamageThreatAssessment,
} from "../../runner-damage-threat-assessment";
import { terminalRandomBreakRescueForRun } from "./remote-contest-random-break-rescue";

/** More cash before the last uncertain attack, without pricing hidden ICE. */
export function runnerTerminalRemoteLiquidityPreparationTarget(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  evaluation: RunnerRunTargetEvaluation,
  candidates: readonly ActionSemanticCandidate[],
): number | undefined {
  if (
    input.playerView.own.clicks <= 1 ||
    evaluation.runActionProjection.sourceKind !== "basic_action" ||
    evaluation.runActionProjection.structure !== "direct_start_run" ||
    !runnerTerminalRemoteContestIsDirectlyMandatory(input, evaluation) ||
    evaluation.pathPassability !== "reachable" ||
    evaluation.routeQuote?.reachability !== "conditional_access" ||
    evaluation.routeQuote.unknownIceCount <= 0 ||
    evaluation.creditsAfterRun < 0 ||
    !candidates.some(
      (candidate) =>
        candidate.actorSide === "runner" &&
        candidate.stateVersion === input.playerView.stateVersion &&
        exactBasicLiquidCreditCandidate(candidate),
    )
  )
    return undefined;
  const credits = input.playerView.own.credits;
  const target = Math.min(
    economy.desiredCreditReserve,
    credits + input.playerView.own.clicks - 1,
  );
  return target > credits ? target : undefined;
}

export function runnerRemoteRepeatedFreeStopEvidence(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): string | undefined {
  if (
    evaluation.accessTargetKind !== "remote" ||
    evaluation.runCommitment !== "probe_only" ||
    evaluation.routeQuote?.reachability === "guaranteed_access" ||
    evaluation.accessPayoff !== "trash_affordable" ||
    evaluation.scoreThreat ||
    runnerCoverageGapIsTerminalRemoteThreat(input, evaluation) ||
    !runnerHasCurrentBasicProbeAction(
      input,
      evaluation.actionId,
      evaluation.targetServerId,
    )
  )
    return undefined;
  const stoppedEventId = runnerObservedFreeStopEventId(
    input,
    evaluation.targetServerId,
  );
  return stoppedEventId
    ? `runner_remote_trash_probe_free_stop_already_observed:${evaluation.targetServerId}:${stoppedEventId}`
    : undefined;
}

export function runnerCriticalDamageContestBlocked(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
  damageThreat: RunnerDamageThreatAssessment = runnerDamageThreatAssessment(
    input,
  ),
): boolean {
  return (
    !runnerTerminalRemoteContestIsDirectlyMandatory(input, evaluation) &&
    (damageThreat.flatlineRisk.level === "confirmed" ||
      damageThreat.flatlineRisk.level === "critical") &&
    damageThreat.flatlineRisk.handCount <
      damageThreat.flatlineRisk.recommendedHandFloor &&
    damageThreat.flatlineRisk.riskyRunServerIds.includes(
      evaluation.targetServerId,
    )
  );
}
export function runnerTerminalRemoteLastChanceKnownPathFundingGap(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): number | undefined {
  const routeFundingGap = evaluation.routeQuote?.fundingGap;
  // Current liquidity can itself make accessPayoffContestable false. This
  // admission only permits a prospective funding quote; its consumers must
  // prove the complete funded path and revalidate the exact Remote parent.
  if (
    !runnerCoverageGapIsTerminalRemoteThreat(input, evaluation) ||
    ((evaluation.pathPassability !== "blocked_unpayable" ||
      evaluation.recommendation !== "gain_credits_first") &&
      !runnerTerminalRemoteContestHasNonlethalDamageFloor(evaluation)) ||
    evaluation.knownAccessState === "known_no_current_payoff" ||
    evaluation.visibleTraceTagHazardUnavoidable === true ||
    (evaluation.routeQuote?.unknownIceCount ?? 0) > 0 ||
    (evaluation.unavoidableVisibleIceHazardCount ?? 0) > 0 ||
    !Number.isSafeInteger(routeFundingGap) ||
    (routeFundingGap ?? 0) <= 0 ||
    evaluation.creditsAfterRun + (routeFundingGap ?? 0) < 0
  ) {
    return undefined;
  }
  return routeFundingGap;
}

export function runnerGuaranteedUrgentRemoteCanSpendToZero(
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  const routeQuote = evaluation.routeQuote;
  return (
    evaluation.accessTargetKind === "remote" &&
    evaluation.scoreThreat &&
    evaluation.pathPassability === "reachable" &&
    evaluation.knownAccessState !== "known_no_current_payoff" &&
    evaluation.accessPayoffContestable !== false &&
    evaluation.creditsAfterRun >= 0 &&
    routeQuote?.reachability === "guaranteed_access" &&
    routeQuote.fundingGap === 0 &&
    routeQuote.unknownIceCount === 0 &&
    routeQuote.effects.length === 0 &&
    routeQuote.conditionalReasons.length === 0 &&
    (routeQuote.conditionalRiskReasons?.length ?? 0) === 0 &&
    (evaluation.unknownUnrezzedIceCount ?? 0) === 0 &&
    (evaluation.visibleIceRunHazards?.length ?? 0) === 0 &&
    (evaluation.unavoidableVisibleIceHazardCount ?? 0) === 0 &&
    evaluation.visibleTraceTagHazardUnavoidable !== true
  );
}

export function runnerTerminalRemoteContestIsDirectlyMandatory(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  const nonLethalDamageFloorLastChance =
    runnerTerminalRemoteContestIsNonlethalDamageFloorLastChance(evaluation);
  const randomBreakLastChance =
    terminalRandomBreakRescueForRun(input, evaluation) !== undefined;
  const fixedTagCleanup = terminalContestHasCompleteFixedTagCleanup(
    input,
    evaluation,
  );
  return (
    runnerCoverageGapIsTerminalRemoteThreat(input, evaluation) &&
    (evaluation.fundingNeed?.startActionFundingGap ?? 0) === 0 &&
    !evaluation.runStartRedirects?.length &&
    evaluation.iceDeflection?.prefer !== "allow" &&
    evaluation.prerunReserveQuote?.status !== "blocked" &&
    !runnerTerminalNonlethalDamageContestAlreadyFailedThisTurn(
      input,
      evaluation,
    ) &&
    (evaluation.pathPassability === "reachable" ||
      nonLethalDamageFloorLastChance ||
      randomBreakLastChance) &&
    (nonLethalDamageFloorLastChance ||
      evaluation.routeQuote?.reachability !== "no_access") &&
    (nonLethalDamageFloorLastChance ||
      (evaluation.routeQuote?.fundingGap ?? 0) <= 0) &&
    evaluation.creditsAfterRun >= 0 &&
    evaluation.knownAccessState !== "known_no_current_payoff" &&
    evaluation.accessPayoffContestable !== false &&
    (evaluation.visibleTraceTagHazardUnavoidable !== true || fixedTagCleanup) &&
    ((evaluation.unavoidableVisibleIceHazardCount ?? 0) === 0 ||
      nonLethalDamageFloorLastChance ||
      fixedTagCleanup)
  );
}

function terminalContestHasCompleteFixedTagCleanup(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  const route = evaluation.routeQuote;
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === evaluation.actionId,
  );
  const hazards = (evaluation.visibleIceRunHazards ?? []).filter(
    (hazard) => hazard.unavoidable,
  );
  if (
    input.side !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main" ||
    input.playerView.run ||
    action?.type !== "start_run" ||
    action.source !== "basic_action" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    route?.reachability !== "guaranteed_access" ||
    route.fundingGap !== 0 ||
    route.unknownIceCount !== 0 ||
    (evaluation.unknownUnrezzedIceCount ?? 0) !== 0 ||
    route.conditionalReasons.length !== 0 ||
    (route.conditionalRiskReasons?.length ?? 0) !== 0 ||
    hazards.length === 0 ||
    hazards.some(
      (hazard) =>
        hazard.kind !== "trace_tag" ||
        hazard.effectType !== "add_tag" ||
        hazard.preventsAccess ||
        hazard.canCauseFlatlineBeforeAccess ||
        !Number.isSafeInteger(hazard.expectedTags) ||
        (hazard.expectedTags ?? 0) <= 0,
    ) ||
    route.effects.some(
      (effect) =>
        effect.kind !== "tags" ||
        effect.preventsAccess ||
        effect.canEndGameBeforeAccess ||
        !Number.isSafeInteger(effect.amount) ||
        (effect.amount ?? 0) <= 0,
    )
  )
    return false;
  const newTags = hazards.reduce(
    (sum, hazard) => sum + hazard.expectedTags!,
    0,
  );
  if (
    route.effects.reduce((sum, effect) => sum + effect.amount!, 0) !== newTags
  )
    return false;
  const tagsToClear = input.playerView.own.tags + newTags;
  const runClicks = action.costs.reduce(
    (sum, cost) => sum + (cost.clicks ?? 0),
    0,
  );
  const runCredits = action.costs.reduce(
    (sum, cost) => sum + (cost.credits ?? 0),
    0,
  );
  // The engine's basic remove_tag costs one click and two general credits.
  // Run-only money, persistent counters and speculative future removal cards
  // do not certify this complete same-turn sequence.
  return (
    input.playerView.own.clicks -
      runClicks -
      (evaluation.futureClicksLost ?? 0) >=
      tagsToClear &&
    Math.min(
      evaluation.creditsAfterRun,
      input.playerView.own.credits - runCredits - route.knownCost,
    ) >=
      tagsToClear * 2
  );
}

function runnerTerminalRemoteContestIsNonlethalDamageFloorLastChance(
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    evaluation.routeQuote !== undefined &&
    evaluation.routeQuote.fundingGap <= 0 &&
    runnerTerminalRemoteContestHasNonlethalDamageFloor(evaluation)
  );
}

function runnerTerminalRemoteContestHasNonlethalDamageFloor(
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    evaluation.pathPassability === "blocked_by_visible_damage_hand_buffer" &&
    evaluation.routeQuote !== undefined &&
    (evaluation.routeQuote.reachability !== "no_access" ||
      evaluation.routeQuote.blockedOnlyByDamage === true) &&
    evaluation.evidence.some(
      (entry) =>
        entry.startsWith(
          "runner_visible_ice_damage_below_required_hand_floor|",
        ) &&
        entry.includes("immediate_flatline:false") &&
        entry.includes("cleanup_flatline:false"),
    )
  );
}

export function runnerTerminalNonlethalDamageContestAlreadyFailedThisTurn(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  if (
    !runnerTerminalRemoteContestIsNonlethalDamageFloorLastChance(evaluation) ||
    !Number.isSafeInteger(input.playerView.turnSerial)
  ) {
    return false;
  }
  const currentTurnSerial = input.playerView.turnSerial as number;
  let targetRunActive = false;
  let targetRunReachedAccess = false;
  let latestTargetRunFailedWithoutAccess = false;
  for (const event of mergedPublicHistory(input)) {
    if (event.turnSerial !== currentTurnSerial) continue;
    const actionType =
      typeof event.publicPayload.actionType === "string"
        ? event.publicPayload.actionType
        : event.type;
    if (
      event.publicPayload.actor === "runner" &&
      (actionType === "start_run" || event.type === "run_started")
    ) {
      targetRunActive = serverIdFromEvent(event) === evaluation.targetServerId;
      targetRunReachedAccess = false;
      if (targetRunActive) latestTargetRunFailedWithoutAccess = false;
      continue;
    }
    if (!targetRunActive) continue;
    if (
      event.publicPayload.actor === "runner" &&
      actionType === "access_card"
    ) {
      targetRunReachedAccess = true;
      latestTargetRunFailedWithoutAccess = false;
      continue;
    }
    const runEndedWithoutAccess =
      (event.publicPayload.actor === "runner" && actionType === "jack_out") ||
      event.type === "run_ended" ||
      (event.publicPayload.actor === "runner" &&
        actionType === "continue_run" &&
        (event.publicPayload.result === "ended" ||
          event.publicPayload.encounterWillEndRun === true));
    if (!runEndedWithoutAccess) continue;
    latestTargetRunFailedWithoutAccess = !targetRunReachedAccess;
    targetRunActive = false;
    targetRunReachedAccess = false;
  }
  return (
    latestTargetRunFailedWithoutAccess ||
    (targetRunActive &&
      !targetRunReachedAccess &&
      (input.playerView.run === null || input.playerView.run === undefined))
  );
}

export function runnerTerminalRemoteContestVisibleHazardFundingGap(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): number | undefined {
  if (
    !runnerCoverageGapIsTerminalRemoteThreat(input, evaluation) ||
    evaluation.pathPassability !== "reachable" ||
    evaluation.knownAccessState === "known_no_current_payoff" ||
    evaluation.accessPayoffContestable === false ||
    evaluation.visibleTraceTagHazardUnavoidable !== true
  ) {
    return undefined;
  }
  const gap = Math.max(
    0,
    ...(evaluation.visibleIceRunHazards ?? []).map((hazard) =>
      hazard.unavoidable && hazard.visibleCorpMaxTraceFundingGap !== undefined
        ? hazard.visibleCorpMaxTraceFundingGap
        : 0,
    ),
  );
  return gap > 0 ? gap : undefined;
}
