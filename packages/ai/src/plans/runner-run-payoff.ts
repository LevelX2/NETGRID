import { visibleRunCrewPayoutEstimate } from "../actions/visible-run-crew-payout";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { PlanSchedulerContext } from "./plan-scheduler";
import type { RunnerRunTargetEvaluation } from "../run-analysis/runner-run-target-types";
import { visibleRunnerTraceThreatOnServer } from "../runner/visible-runner-threat";
import {
  hasHardwareSearchOpportunity,
  runnerBasicCentralAccessCoversStoredCards,
  runnerRunProjectionPreservesNormalAccess,
} from "../actions/run-action-projection";
import { isCorpRunRezSurchargeDefinition } from "@netgrid/cards/planning";
export function runnerCardRunHasVisibleDifferentialPayoff(
  input: PlanSchedulerContext["input"],
  candidate: ActionSemanticCandidate,
  serverId: string,
  runTargetEvaluations?: readonly RunnerRunTargetEvaluation[],
): boolean {
  const server = input.playerView.servers.find(
    (entry) => entry.id === serverId,
  );
  if (!server) return false;
  if (candidate.conditions.some((condition) => condition.status === "absent")) {
    return false;
  }
  if (
    candidate.conditions.some(
      (condition) => condition.kind === "requires_encounter",
    ) &&
    server.ice.length === 0
  ) {
    return false;
  }
  if (
    candidate.conditions.some(
      (condition) => condition.kind === "requires_rezzed_ice",
    ) &&
    !server.ice.some((ice) => ice.rezzed === true)
  ) {
    return false;
  }
  const route = runTargetEvaluations?.find(
    (evaluation) =>
      evaluation.actionId === candidate.actionId &&
      evaluation.targetServerId === serverId,
  );
  if (
    route?.runActionProjection.runRepaymentFromOfferedEvent &&
    route.runActionProjection.runRepayment
  ) {
    const advance = route.runActionProjection.runRepayment;
    const ordinary = runTargetEvaluations?.find(
      (e) =>
        e.targetServerId === serverId &&
        e.accessServerId === route.accessServerId &&
        e.runActionProjection.sourceKind === "basic_action",
    );
    return (
      input.playerView.own.gripOrHq.length > advance.meatDamage &&
      route.pathPassability === "reachable" &&
      route.routeQuote?.reachability === "guaranteed_access" &&
      ordinary !== undefined &&
      (ordinary.pathPassability !== "reachable" ||
        ordinary.routeQuote?.reachability !== "guaranteed_access") &&
      (route.accessPayoff === "agenda" || route.accessPayoff === "score_threat")
    );
  }
  if (route?.runActionProjection.ignoreApSubroutinesAndNetCoreDamage) {
    const ordinary = runTargetEvaluations?.find(
      (e) =>
        e.targetServerId === serverId &&
        e.accessServerId === route.accessServerId &&
        e.runActionProjection.sourceKind === "basic_action",
    );
    const protectedQuote = route.routeQuote;
    const ordinaryQuote = ordinary?.routeQuote;
    if (
      !protectedQuote ||
      !ordinaryQuote ||
      protectedQuote.reachability !== "guaranteed_access" ||
      route.pathPassability !== "reachable"
    )
      return false;
    return (
      ordinaryQuote.reachability !== "guaranteed_access" ||
      (ordinary &&
        route.pathCost < ordinary.pathCost &&
        ordinary.pathCost - route.pathCost >= 2) ||
      ordinaryQuote.effects.some(
        (effect) =>
          effect.kind === "damage" &&
          (effect.amount ?? 0) > 0 &&
          !protectedQuote.effects.some(
            (other) =>
              other.kind === "damage" &&
              other.sourceDefinitionId === effect.sourceDefinitionId &&
              (other.amount ?? 0) >= (effect.amount ?? 0),
          ),
      )
    );
  }
  const activatedStrengthQuote = input.legalActions.find(
    (action) =>
      action.actionId === candidate.actionId &&
      action.type === "activated_card_ability",
  )?.runEncounterProjectionQuote;
  if (
    activatedStrengthQuote &&
    (activatedStrengthQuote.encounterIceBaseStrengthZeroSubtype ||
      (activatedStrengthQuote.encounterIceStrengthDelta ?? 0) < 0)
  ) {
    const ordinary = runTargetEvaluations?.find(
      (e) =>
        e.targetServerId === serverId &&
        e.accessServerId === route?.accessServerId &&
        e.runActionProjection.sourceKind === "basic_action",
    );
    return !!(
      route &&
      ordinary &&
      route.routeQuote?.reachability === "guaranteed_access" &&
      route.pathPassability === "reachable" &&
      (ordinary.routeQuote?.reachability !== "guaranteed_access" ||
        route.creditsAfterRun > ordinary.creditsAfterRun)
    );
  }
  if (route?.runActionProjection.accessReplacement === "successful_run_counter_sabotage")
    return route.pathPassability === "reachable" && route.knownAccessState === "known_payoff" &&
      route.accessPayoff === "access_bonus";
  const rezLockPosition = route?.runActionProjection.rezLockTargetPosition;
  if (route && rezLockPosition !== undefined) {
    const locked = server.ice[rezLockPosition - 1];
    if (!locked || locked.rezzed || route.pathPassability !== "reachable")
      return false;
    const basic = runTargetEvaluations?.find(
      (e) =>
        e.targetServerId === serverId &&
        e.accessServerId === route.accessServerId &&
        e.runActionProjection.sourceKind === "basic_action",
    );
    // Denying rez is useful only if it changes a route the Corp could defend.
    // A rezzed target is not derezzed and a safely free direct path dominates.
    return (
      basic !== undefined &&
      basic.routeQuote?.reachability !== "guaranteed_access" &&
      (route.routeQuote?.reachability === "guaranteed_access" ||
        (basic.unknownUnrezzedIceCount ?? 0) >
          (route.unknownUnrezzedIceCount ?? 0))
    );
  }
  if (
    route?.runActionProjection.accessReplacement ===
    "reduce_fort_ice_strength_for_turn"
  )
    return (
      serverId === "hq" &&
      route.pathPassability === "reachable" &&
      route.knownAccessState === "known_payoff" &&
      route.accessPayoff === "access_bonus"
    );
  if (
    route?.runActionProjection.accessReplacement ===
    "private_hq_operation_review"
  )
    return (
      serverId === "hq" &&
      route.pathPassability === "reachable" &&
      route.knownAccessState === "known_payoff" &&
      route.accessPayoff === "access_bonus"
    );
  const crew = route?.runActionProjection.cyberpunkBreachProjection;
  if (
    route &&
    crew &&
    crew.server === serverId &&
    (serverId === "hq" || serverId === "rd") &&
    route.accessServerId === serverId &&
    route.pathPassability === "reachable"
  ) {
    const stored =
      serverId === "hq"
        ? input.playerView.opponent.handCount
        : input.playerView.opponent.deckCount;
    return (
      (crew.extraAccess > 0 &&
        !runnerBasicCentralAccessCoversStoredCards(
          input.playerView,
          serverId,
        )) ||
      (crew.soloTrashes > 0 && (stored > 0 || server.root.length > 0))
    );
  }
  if (
    route &&
    route.pathPassability === "reachable" &&
    visibleRunCrewPayoutEstimate(input.playerView, route.runActionProjection) >
      0
  )
    return true;
  if (route && hasHardwareSearchOpportunity(input, route.runActionProjection))
    return true;
  return (candidate.effectTargets ?? []).some((target) => {
    if (
      target === "optional_runner_gain_credits" ||
      target === "run.successful_run_credit_gain"
    ) {
      const quoted = runTargetEvaluations?.find(
        (e) =>
          e.actionId === candidate.actionId && e.targetServerId === serverId,
      );
      if (
        target === "optional_runner_gain_credits" ||
        quoted?.runActionProjection.accessReplacement ===
          "optional_runner_gain_credits"
      )
        return (
          quoted !== undefined &&
          !runnerRunProjectionPreservesNormalAccess(
            input,
            quoted.runActionProjection,
          )
        );
    }
    if (
      target === "make_run" ||
      target === "make_chosen_server_run" ||
      (target.startsWith("make_") && target.endsWith("_run")) ||
      target === "ends_run_after_effect" ||
      target === "run.successful_run_self_tag" ||
      target === "run.after_completed_self_damage"
    ) {
      return false;
    }
    if (target === "run.temporary_credits") {
      const fundedRun = runTargetEvaluations?.find(
        (evaluation) =>
          evaluation.actionId === candidate.actionId &&
          evaluation.targetServerId === serverId,
      );
      if (
        !fundedRun ||
        (fundedRun.runActionProjection.temporaryRunCredits ?? 0) <= 0
      ) {
        return false;
      }
      // A finite run pool has no carry-over value. Compare the actual route,
      // keeping potential funding through still unknown ICE explicit.
      if ((fundedRun.unknownUnrezzedIceCount ?? 0) > 0) return true;
      return (
        runTargetEvaluations?.some(
          (directRun) =>
            directRun.runActionProjection.sourceKind === "basic_action" &&
            directRun.targetServerId === fundedRun.targetServerId &&
            directRun.accessServerId === fundedRun.accessServerId &&
            (fundedRun.creditsAfterRun > directRun.creditsAfterRun ||
              (fundedRun.pathPassability === "reachable" &&
                directRun.pathPassability !== "reachable")),
        ) === true
      );
    }
    if (target === "derez" || target.includes("trash_rezzed_ice_on_fort")) {
      return server.ice.some((ice) => ice.rezzed === true);
    }
    if (target === "bypass_first_ice") {
      if (server.ice.length === 0) return false;
      const bypassEvaluation = runTargetEvaluations?.find(
        (evaluation) =>
          evaluation.actionId === candidate.actionId &&
          evaluation.targetServerId === serverId,
      );
      if (!bypassEvaluation) return true;
      const directRunDominates = runTargetEvaluations?.some(
        (evaluation) =>
          evaluation.actionId !== bypassEvaluation.actionId &&
          evaluation.runActionProjection.sourceKind === "basic_action" &&
          evaluation.targetServerId === bypassEvaluation.targetServerId &&
          evaluation.accessServerId === bypassEvaluation.accessServerId &&
          runnerBasicRunDominatesBypassRoute(evaluation, bypassEvaluation),
      );
      return directRunDominates !== true;
    }
    if (target === "matching_printed_rez_cost_surcharge") {
      // The surcharge changes only a future rez; rezzed ICE cannot pay it again.
      return server.ice.some((ice) => ice.rezzed === false);
    }
    if (target === "fixed_rez_cost_surcharge") {
      const action = input.legalActions.find(
        (entry) => entry.actionId === candidate.actionId,
      );
      const rule = {
        kind: action?.payload?.corpRezCostSurchargeKind,
        amount: action?.payload?.corpRezCostSurchargeAmount,
      };
      if (!isCorpRunRezSurchargeDefinition(rule) || rule.kind !== "fixed")
        throw Error("run_action_rez_surcharge_quote_invalid");
      return rule.amount > 0 && server.ice.some((ice) => ice.rezzed === false);
    }
    if (target === "other_fort_rezzed_ice_surcharge") {
      return (
        server.ice.some((ice) => ice.rezzed === false) &&
        input.playerView.servers.some(
          (other) =>
            other.id !== server.id &&
            other.ice.some((ice) => ice.rezzed === true),
        )
      );
    }
    if (target === "run.trace_link_bonus") {
      return visibleRunnerTraceThreatOnServer(input, serverId);
    }
    if (target === "run.expose_approached_ice_before_rez") {
      const quotedRun = runTargetEvaluations?.find(
        (evaluation) =>
          evaluation.actionId === candidate.actionId &&
          evaluation.targetServerId === serverId,
      );
      return (
        quotedRun?.runActionProjection.eventApproachIceExposeBeforeRez ===
          true &&
        server.ice.some((ice) => ice.known === false && ice.rezzed === false)
      );
    }
    return true;
  });
}

function runnerBasicRunDominatesBypassRoute(
  directRun: RunnerRunTargetEvaluation,
  bypassRun: RunnerRunTargetEvaluation,
): boolean {
  if (
    directRun.pathPassability !== "reachable" ||
    bypassRun.pathPassability !== "reachable" ||
    directRun.recommendation !== bypassRun.recommendation ||
    directRun.accessPayoff !== bypassRun.accessPayoff ||
    directRun.knownAccessState !== bypassRun.knownAccessState ||
    directRun.multiaccessAvailable !== bypassRun.multiaccessAvailable ||
    directRun.runCommitment !== bypassRun.runCommitment ||
    directRun.creditsAfterRun < bypassRun.creditsAfterRun ||
    (directRun.unknownUnrezzedIceCount ?? 0) >
      (bypassRun.unknownUnrezzedIceCount ?? 0) ||
    (directRun.visibleIceHazardPenalty ?? 0) >
      (bypassRun.visibleIceHazardPenalty ?? 0) ||
    (directRun.futureClicksLost ?? 0) > (bypassRun.futureClicksLost ?? 0) ||
    (directRun.expectedTagsFromVisibleIce ?? 0) >
      (bypassRun.expectedTagsFromVisibleIce ?? 0) ||
    (directRun.unavoidableVisibleIceHazardCount ?? 0) >
      (bypassRun.unavoidableVisibleIceHazardCount ?? 0) ||
    directRun.visibleTraceTagHazardUnavoidable === true ||
    directRun.randomBreakOrDamageRiskAssessment !== undefined ||
    bypassRun.randomBreakOrDamageRiskAssessment !== undefined
  ) {
    return false;
  }
  return true;
}
