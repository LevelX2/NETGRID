import { actionClickCost } from "../runtime/action-cost";
import type { AiDecisionInput } from "@netgrid/shared";
import { runnerRunProjectionPreservesNormalAccess } from "../actions/run-action-projection";
import type { RunnerRunTargetEvaluation } from "../runner-run-target-evaluation";
import { runnerAgendaStealCreditRequirement } from "../run-analysis/runner-agenda-steal-cost";
import { runnerTerminalContestThreat } from "../runtime/runner-terminal-contest-threat";
export const INFORMATION_PROBE_KNOWN_PATH_CREDIT_BUDGET = 1;

/** Shared central-parent admission, also consumed before paid preparation. */
export function runnerCostlyCentralRunIsBelowHandBuffer(
  handSize: number,
  minimumHandBuffer: number,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    handSize < minimumHandBuffer &&
    evaluation.pathCost > 0 &&
    evaluation.accessPayoff !== "agenda" &&
    evaluation.accessPayoff !== "score_threat"
  );
}

export function runPurposeForEvaluation(
  evaluation: RunnerRunTargetEvaluation,
): "access" | "multiaccess" | "information" | "contest" {
  if (
    evaluation.hqInspection ||
    evaluation.runActionProjection.accessReplacement === "private_look_top_rd"
  ) {
    return "information";
  }
  if (evaluation.fortIceTrashObjective) return "access";
  if (
    evaluation.scoreThreat ||
    evaluation.prerunReserveQuote?.riskTolerance ===
      "terminal_remote_last_chance"
  ) {
    return "contest";
  }
  if (
    evaluation.runCommitment === "probe_only" &&
    evaluation.accessPayoff === "unknown"
  ) {
    return "information";
  }
  if (evaluation.multiaccessAvailable) return "multiaccess";
  if (
    evaluation.accessPayoff === "unknown" &&
    (evaluation.accessTargetKind === "hq" ||
      (evaluation.accessTargetKind === "rd" &&
        evaluation.recommendation === "gain_credits_first"))
  )
    return "information";
  if (
    evaluation.recommendation === "run_if_free" &&
    (evaluation.knownAccessState === "unknown" ||
      evaluation.knownAccessState === "fresh")
  ) {
    return "information";
  }
  return evaluation.targetKind === "remote" ? "contest" : "access";
}

export function runnerTerminalCentralAccess(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    runnerRunProjectionPreservesNormalAccess(
      input,
      evaluation.runActionProjection,
    ) &&
    (evaluation.targetServerId === "hq" ||
      evaluation.targetServerId === "rd") &&
    evaluation.knownAccessState !== "known_no_current_payoff" &&
    input.playerView.own.agendaPoints >= input.playerView.agendaPointsToWin - 1
  );
}

/** Only a payable normal basic run can use the actual restricted payment.
 * The gross path cost remains binding for the encounter and all support. */
export function runnerCentralProbeLiquidCost(
  evaluation: RunnerRunTargetEvaluation,
): number | undefined {
  const quote = evaluation.routeQuote;
  const reserve = evaluation.prerunReserveQuote;
  if (
    !quote ||
    (evaluation.targetServerId !== "hq" &&
      evaluation.targetServerId !== "rd") ||
    evaluation.accessServerId !== evaluation.targetServerId ||
    evaluation.runActionProjection.sourceKind !== "basic_action" ||
    evaluation.runActionProjection.structure !== "direct_start_run" ||
    evaluation.runActionProjection.accessReplacement ||
    evaluation.pathPassability !== "reachable" ||
    evaluation.accessPayoff !== "unknown" ||
    evaluation.fundingNeed.reason !== "none" ||
    (evaluation.recommendation !== "run_now" &&
      evaluation.recommendation !== "run_if_free") ||
    (reserve?.status !== "satisfied" && reserve?.status !== "not_required") ||
    quote.reachability === "no_access" ||
    quote.fundingGap !== 0 ||
    quote.effects.length > 0 ||
    quote.conditionalReasons.some(
      (reason) => reason !== "unknown_ice_on_route",
    ) ||
    quote.conditionalRiskReasons?.length ||
    quote.preRunPreparation ||
    evaluation.pathCost !== quote.guaranteedKnownCost ||
    quote.knownCost !== quote.guaranteedKnownCost
  )
    return undefined;
  const restricted = quote.restrictedCreditsSpent ?? 0;
  const liquid = evaluation.pathCost - restricted;
  if (
    !Number.isSafeInteger(restricted) ||
    restricted < 0 ||
    !Number.isSafeInteger(liquid) ||
    liquid < 0 ||
    quote.availableCredits - evaluation.creditsAfterRun !== liquid
  )
    return undefined;
  return liquid;
}

function withinInformationBudget(evaluation: RunnerRunTargetEvaluation) {
  if (evaluation.pathCost <= INFORMATION_PROBE_KNOWN_PATH_CREDIT_BUDGET)
    return true;
  const liquid = runnerCentralProbeLiquidCost(evaluation);
  return (
    liquid !== undefined && liquid <= INFORMATION_PROBE_KNOWN_PATH_CREDIT_BUDGET
  );
}

export function runnerInformationProbeCanUseQuotedPath(
  evaluation: RunnerRunTargetEvaluation,
  directlyConvertible: boolean,
  terminalCentralAccess = false,
): boolean {
  if (
    evaluation.pathPassability !== "reachable" ||
    (evaluation.routeQuote?.fundingGap ?? 0) > 0
  ) {
    return false;
  }
  if (terminalCentralAccess || withinInformationBudget(evaluation)) {
    return true;
  }
  if (!directlyConvertible) return false;
  return runnerInformationProbeKnownPathIsAdmitted(evaluation);
}

/** Funding cannot change the purpose or known-cost limit of an information probe. */
export function runnerInformationProbeKnownPathIsAdmitted(
  evaluation: RunnerRunTargetEvaluation,
  terminalCentralAccess = false,
): boolean {
  return (
    terminalCentralAccess ||
    withinInformationBudget(evaluation) ||
    evaluation.evidence.some(
      (entry) =>
        entry === "central_memory_payoff:partial_known" ||
        entry === "remote_memory_payoff:partial_unknown",
    )
  );
}

// The route keeps potential effects for diagnostics even when the path
// ledger has already paid to avoid them. Only pure, fully covered tags
// qualify here. Mixed effects and uncertain payments retain their veto.
export function runnerSurplusProbeHasCoveredTagPath(
  target: RunnerRunTargetEvaluation,
): boolean {
  const route = target.routeQuote;
  const hazards = target.visibleIceRunHazards;
  return (
    route !== undefined &&
    route.effects.length > 0 &&
    route.effects.every((effect) => effect.kind === "tags") &&
    route.conditionalReasons.every(
      (reason) => reason === "unknown_ice_on_route",
    ) &&
    !route.conditionalRiskReasons?.length &&
    hazards?.length === route.effects.length &&
    hazards.every(
      (hazard) =>
        hazard.effectType === "add_tag" &&
        hazard.unavoidable === false &&
        hazard.minimumAvoidanceCost !== undefined &&
        Number.isSafeInteger(hazard.minimumAvoidanceCost) &&
        hazard.minimumAvoidanceCost >= 0,
    ) &&
    target.expectedTagsFromVisibleIce === 0 &&
    target.unavoidableVisibleIceHazardCount === 0 &&
    target.creditsAfterAvoidingVisibleIceHazards === target.creditsAfterRun
  );
}

export function runnerFinalClickCentralAccessBeforeTerminalScore(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
  runTargets: readonly RunnerRunTargetEvaluation[],
  protectedLiquidFloor: number,
): boolean {
  const view = input.playerView;
  const quote = evaluation.routeQuote;
  if (
    input.side !== "runner" ||
    view.own.clicks !== 1 ||
    (evaluation.accessTargetKind !== "hq" &&
      evaluation.accessTargetKind !== "rd") ||
    !runnerRunProjectionPreservesNormalAccess(
      input,
      evaluation.runActionProjection,
    ) ||
    (evaluation.runActionProjection.postRunSelfDamage ?? 0) > 0 ||
    (evaluation.runActionProjection.successfulRunSelfTags ?? 0) > 0 ||
    evaluation.pathPassability !== "reachable" ||
    !quote ||
    quote.reachability === "no_access" ||
    quote.fundingGap !== 0 ||
    quote.effects.length !== 0 ||
    quote.conditionalReasons.some(
      (reason) => reason !== "unknown_ice_on_route",
    ) ||
    (quote.conditionalRiskReasons?.length ?? 0) !== 0 ||
    (evaluation.prerunReserveQuote?.status !== "not_required" &&
      evaluation.prerunReserveQuote?.status !== "satisfied") ||
    (evaluation.fundingNeed.reason !== "post_run_floor_gap" &&
      evaluation.recommendation !== "run_now" &&
      evaluation.recommendation !== "run_if_free") ||
    evaluation.knownAccessState === "known_no_current_payoff" ||
    evaluation.accessPayoffContestable === false
  )
    return false;
  const stealCost = runnerAgendaStealCreditRequirement(
    input,
    evaluation.accessServerId,
    evaluation.accessPayoff === "agenda"
      ? evaluation.accessFacts.knownTargetDefinitionIds
      : undefined,
  );
  if (
    stealCost === undefined ||
    evaluation.creditsAfterRun - stealCost < protectedLiquidFloor
  )
    return false;

  const currentActions = input.legalActions.filter(
    (action) =>
      action.side === "runner" &&
      action.expiresAtStateVersion === view.stateVersion,
  );
  const currentRun = currentActions.some(
    (action) =>
      action.actionId === evaluation.actionId &&
      action.type === evaluation.runActionProjection.actionType &&
      (action.type === "start_run" || action.type === "play_event") &&
      action.payload?.serverId === evaluation.targetServerId &&
      actionClickCost(action) ===
        1,
  );
  // A free preparation might still enable a contest without using this click.
  if (
    !currentRun ||
    currentActions.some(
      (action) =>
        action.type !== "end_turn" &&
        action.costs.every((cost) => (cost.clicks ?? 0) === 0),
    )
  )
    return false;

  const threat = runnerTerminalContestThreat(input);
  const pointsNeeded = view.agendaPointsToWin - view.own.agendaPoints;
  if (
    !threat?.remoteServerIds.length ||
    pointsNeeded <= 0 ||
    ![...view.own.scoreArea, ...(view.opponent.scoreArea ?? [])].some(
      (card) =>
        card.known &&
        card.type === "agenda" &&
        typeof card.agendaPoints === "number" &&
        card.agendaPoints >= pointsNeeded,
    )
  )
    return false;

  const legalIds = new Set(currentActions.map((action) => action.actionId));
  const remoteRoutes = runTargets.filter(
    (target) => target.targetKind === "remote" && legalIds.has(target.actionId),
  );
  const remoteRunBlocked = (target: RunnerRunTargetEvaluation) =>
    target.pathPassability !== "reachable" ||
    !target.routeQuote ||
    target.routeQuote.reachability === "no_access" ||
    target.routeQuote.fundingGap > 0 ||
    target.prerunReserveQuote?.status === "blocked" ||
    target.accessPayoffContestable === false ||
    target.visibleTraceTagHazardUnavoidable === true ||
    (target.unavoidableVisibleIceHazardCount ?? 0) > 0;
  return (
    !remoteRoutes.some(
      (target) =>
        target.knownAccessState !== "known_no_current_payoff" &&
        !remoteRunBlocked(target),
    ) &&
    threat.remoteServerIds.every((serverId) =>
      remoteRoutes.some((target) => target.targetServerId === serverId),
    )
  );
}

export function runnerTerminalRemoteUnreachableCentralLastChance(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
  runTargets: readonly RunnerRunTargetEvaluation[],
): boolean {
  if (
    !runnerRunProjectionPreservesNormalAccess(
      input,
      evaluation.runActionProjection,
    ) ||
    input.playerView.own.agendaPoints <
      input.playerView.agendaPointsToWin - 1 ||
    (evaluation.targetServerId !== "hq" &&
      evaluation.targetServerId !== "rd") ||
    evaluation.pathPassability !== "reachable" ||
    evaluation.routeQuote?.reachability === "no_access" ||
    evaluation.prerunReserveQuote?.status === "blocked" ||
    evaluation.knownAccessState === "known_no_current_payoff" ||
    evaluation.accessPayoffContestable === false ||
    evaluation.creditsAfterRun < 0 ||
    evaluation.visibleTraceTagHazardUnavoidable === true ||
    (evaluation.unavoidableVisibleIceHazardCount ?? 0) > 0
  ) {
    return false;
  }
  const threat = runnerTerminalContestThreat(input);
  if (!threat || threat.remoteServerIds.length === 0) return false;

  // A blocked scoring fort does not make centrals the last available access.
  // Other live remotes keep their own current route and access-risk admission;
  // their hidden contents are never presumed to contain an agenda.
  if (
    runTargets.some(
      (candidate) =>
        candidate.targetKind === "remote" &&
        input.legalActions.some(
          (action) =>
            action.actionId === candidate.actionId &&
            action.side === "runner" &&
            action.expiresAtStateVersion === input.playerView.stateVersion,
        ) &&
        candidate.pathPassability === "reachable" &&
        candidate.routeQuote?.reachability === "guaranteed_access" &&
        candidate.routeQuote.fundingGap === 0 &&
        candidate.prerunReserveQuote?.status !== "blocked" &&
        candidate.knownAccessState !== "known_no_current_payoff" &&
        candidate.accessPayoffContestable !== false &&
        candidate.creditsAfterRun >= 0 &&
        candidate.visibleTraceTagHazardUnavoidable !== true &&
        (candidate.unavoidableVisibleIceHazardCount ?? 0) === 0,
    )
  )
    return false;

  return threat.remoteServerIds.every((serverId) => {
    const remoteEvaluations = runTargets.filter(
      (candidate) =>
        candidate.targetKind === "remote" &&
        candidate.targetServerId === serverId,
    );
    return (
      remoteEvaluations.length > 0 &&
      remoteEvaluations.every(
        (candidate) => candidate.pathPassability !== "reachable",
      )
    );
  });
}
