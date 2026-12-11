import { runnerKnownAgendaRunEvaluationIsCertified } from "./runner-plan-run-route-facts";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import { type AiDecisionInput } from "@netgrid/shared";
import {
  runnerGuaranteedUrgentRemoteCanSpendToZero,
  runnerTerminalRemoteContestIsDirectlyMandatory,
  runnerTerminalRemoteContestVisibleHazardFundingGap,
  runnerTerminalRemoteLastChanceKnownPathFundingGap,
  runnerTerminalRemoteLiquidityPreparationTarget,
} from "../runner/remote-contest/remote-contest-admission";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

import { createRunnerCreditDemand } from "../plans/credit-demand";

import { searchFundingRoutes } from "../plans/funding-route";

import type {
  RunnerRunFundingSupport,
  RunnerFundedRunAdmission,
} from "../plans/runner-funding-service-contract";

import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../runner-run-target-evaluation";
import { runnerCardRunHasVisibleDifferentialPayoff } from "../plans/runner-run-payoff";

import { runnerExactFundingRouteContract } from "../runtime/runner-exact-funding-routes";

import {
  assessRunnerRunFundingAdmission,
  runnerRunTargetIsDirectlyConvertible,
} from "../runtime/runner-run-funding-admission";

import { runnerTerminalContestThreat } from "../runtime/runner-terminal-contest-threat";
import { archivesHasVisibleKnownAgenda } from "../runtime/visible-server-agenda-facts";
import { runnerArchivesHasQualifiedHiddenPayoff } from "../runtime/runner-archives-score";
import { runnerHeapIncomePreparation } from "./runner-heap-income-preparation";
import { runnerRunResourcePolicy } from "./runner-run-resource-policy";

export function runnerRunFundingSupport(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  evaluation: RunnerRunTargetEvaluation,
  runTargets: readonly RunnerRunTargetEvaluation[],
  candidates: readonly ActionSemanticCandidate[],
  options?: {
    acceptFundedRun: RunnerFundedRunAdmission;
    requireCompleteKnownPath?: true;
  },
): RunnerRunFundingSupport | undefined {
  const terminalPreparationTarget =
    runnerTerminalRemoteLiquidityPreparationTarget(
      input,
      economy,
      evaluation,
      candidates,
    );
  const terminalPreparationGap =
    terminalPreparationTarget === undefined
      ? undefined
      : terminalPreparationTarget - input.playerView.own.credits;
  const terminalVisibleHazardFundingGap =
    runnerTerminalRemoteContestVisibleHazardFundingGap(input, evaluation);
  const terminalKnownPathGap =
    runnerTerminalRemoteLastChanceKnownPathFundingGap(input, evaluation);
  const urgentPayoff = runnerRunHasExactUrgency(input, evaluation);
  const knownAgendaGap = runnerKnownAgendaRunEvaluationIsCertified(
    input,
    candidates,
    evaluation,
    evaluation.targetServerId,
    "funding",
  )
    ? evaluation.routeQuote!.fundingGap
    : undefined;
  const hasStructuredFundingNeed =
    evaluation.fundingNeed !== undefined &&
    evaluation.fundingNeed.reason !== "none";
  if (
    evaluation.knownAccessState === "known_no_current_payoff" ||
    (evaluation.recommendation === "draw_for_damage_buffer" &&
      terminalKnownPathGap === undefined) ||
    evaluation.accessTargetKind === "archives" ||
    input.playerView.own.clicks <= 1 ||
    (evaluation.score <= 0 &&
      !urgentPayoff &&
      terminalVisibleHazardFundingGap === undefined) ||
    (!hasStructuredFundingNeed &&
      evaluation.recommendation !== "gain_credits_first" &&
      terminalVisibleHazardFundingGap === undefined &&
      terminalPreparationGap === undefined)
  ) {
    return undefined;
  }
  if (
    terminalPreparationGap === undefined &&
    runnerRunTargetCanConvertNow(input, economy, evaluation, candidates)
  ) {
    return undefined;
  }
  const requiredPostRunReserve = runnerRunRequiredPostRunReserve(
    input,
    candidates,
    economy,
    evaluation,
  );
  const admission = assessRunnerRunFundingAdmission({
    input,
    target: evaluation,
    runTargets,
    economy,
    urgentScoreThreat: urgentPayoff,
    considerCombinedHandRepair: true,
    ...(requiredPostRunReserve !== undefined ? { requiredPostRunReserve } : {}),
  });
  if (
    !admission.admitted &&
    knownAgendaGap === undefined &&
    terminalVisibleHazardFundingGap === undefined &&
    terminalKnownPathGap === undefined &&
    terminalPreparationGap === undefined
  ) {
    return undefined;
  }
  const conservativeGap =
    knownAgendaGap ??
    terminalKnownPathGap ??
    terminalVisibleHazardFundingGap ??
    terminalPreparationGap ??
    admission.concreteFundingGap;
  const remote = evaluation.accessTargetKind === "remote";
  const dedupeKey = remote
    ? `remote:${evaluation.targetServerId}`
    : `central:${evaluation.targetServerId}`;
  const parentModule = remote
    ? "runner.contest_remote"
    : "runner.pressure_central";
  const parentPlanInstanceId = planInstanceIdForProposal({
    moduleId: parentModule,
    dedupeKey: dedupeKey,
  });
  const conditionalTerminalFunding =
    (terminalVisibleHazardFundingGap !== undefined ||
      runnerRunResourcePolicy(evaluation.prerunReserveQuote) ===
        "terminal_contest") &&
    (evaluation.routeQuote?.unknownIceCount ?? 0) > 0;
  const routeContext = {
    demandId: `run-support:${dedupeKey}`,
    sourcePlanId: parentPlanInstanceId,
    purpose: "current_run",
    hardness: "hard",
    deadline: "end_of_current_turn",
    remainingClicks: Math.max(0, input.playerView.own.clicks - 1),
    allowStrategicExchange: true,
    paymentWindowTarget: evaluation,
    debtFinancingParent: {
      planInstanceId: parentPlanInstanceId,
      runActionId: evaluation.actionId,
      targetServerId: evaluation.targetServerId,
      accessPayoff: evaluation.accessPayoff,
      scoreThreat: evaluation.scoreThreat,
      score: evaluation.score,
      pathPassability: evaluation.pathPassability,
      creditsAfterRun: evaluation.creditsAfterRun,
      unknownUnrezzedIceCount: evaluation.unknownUnrezzedIceCount ?? 0,
      riskyUniversalCoverage: evaluation.riskyUniversalCoverage,
      remainingClicksAfterRun: Math.max(0, input.playerView.own.clicks - 2),
    },
  } as const;
  let route = runnerExactFundingRouteContract(input, candidates, {
    ...routeContext,
    priority: urgentPayoff
      ? "acute_hard_plan_blocker"
      : "current_foreground_plan",
    targetCredits: input.playerView.own.credits + conservativeGap,
    ...(knownAgendaGap !== undefined
      ? {
          acceptFundedRun: (
            fundedInput: AiDecisionInput,
            fundedTarget: RunnerRunTargetEvaluation,
          ) =>
            runnerKnownAgendaRunEvaluationIsCertified(
              fundedInput,
              candidates,
              fundedTarget,
              evaluation.targetServerId,
            ) &&
            (!options || options.acceptFundedRun(fundedInput, fundedTarget)),
        }
      : conditionalTerminalFunding
        ? {
            acceptFundedRun: (fundedInput, fundedTarget) =>
              fundedTarget.actionId === evaluation.actionId &&
              fundedTarget.targetServerId === evaluation.targetServerId &&
              runnerTerminalRemoteContestIsDirectlyMandatory(
                fundedInput,
                fundedTarget,
              ) &&
              (!options || options.acceptFundedRun(fundedInput, fundedTarget)),
          }
        : options
          ? { acceptFundedRun: options.acceptFundedRun }
          : {}),
    ...(options?.requireCompleteKnownPath ||
    knownAgendaGap !== undefined ||
    terminalKnownPathGap !== undefined ||
    (terminalVisibleHazardFundingGap !== undefined &&
      !conditionalTerminalFunding)
      ? { requireCompleteKnownPath: true }
      : {}),
    evidence: [
      `runner_run_support_target:${evaluation.targetServerId}`,
      "runner_run_conversion_click_reserved:1",
      admission.reasonCode,
    ],
  });
  if (terminalKnownPathGap !== undefined && route.routeActionIds.length === 0) {
    const terminalRoute = runnerExactFundingRouteContract(input, candidates, {
      ...routeContext,
      priority: "acute_hard_plan_blocker",
      targetCredits: input.playerView.own.credits + terminalKnownPathGap,
      ...(options ? { acceptFundedRun: options.acceptFundedRun } : {}),
      requireCompleteKnownPath: true,
      evidence: [
        `runner_run_support_target:${evaluation.targetServerId}`,
        "runner_run_conversion_click_reserved:1",
        "runner_terminal_remote_last_chance_known_path_funding",
      ],
    });
    if (terminalRoute.routeActionIds.length > 0) {
      route = terminalRoute;
    } else {
      route.routeAssessment.evidenceCodes.push(
        "runner_funding_complete_known_path_uncovered",
      );
    }
  }
  const recovery =
    (terminalKnownPathGap !== undefined ||
      terminalVisibleHazardFundingGap !== undefined) &&
    route.routeActionIds.length === 0
      ? runnerHeapIncomePreparation(input, candidates, evaluation)
      : undefined;
  if (recovery)
    route = {
      routeActionIds: recovery.routeActionIds,
      routeAssessment: recovery.routeAssessment,
    };
  const gap = recovery
    ? Math.max(0, recovery.targetCredits - input.playerView.own.credits)
    : terminalKnownPathGap !== undefined && route.routeActionIds.length > 0
      ? terminalKnownPathGap
      : conservativeGap;
  const terminalKnownPathRouteSelected =
    terminalKnownPathGap !== undefined &&
    gap === terminalKnownPathGap &&
    route.routeActionIds.length > 0;
  return {
    needId: `run-support:${dedupeKey}`,
    gap,
    targetCredits: input.playerView.own.credits + gap,
    priorityClass: urgentPayoff ? "P2" : "P4",
    parentPlanInstanceId,
    driver: {
      kind: remote ? "contest" : "run",
      targetId: evaluation.targetServerId,
      reasonCode:
        terminalPreparationGap !== undefined
          ? "terminal_remote_uncertain_path_liquidity"
          : terminalKnownPathRouteSelected
            ? "terminal_remote_last_chance_known_path_funding"
            : terminalVisibleHazardFundingGap !== undefined
              ? "terminal_remote_visible_hazard_funding_gap"
              : admission.reasonCode,
    },
    ...route,
    evidenceCode:
      terminalPreparationGap !== undefined
        ? `runner_run_support_terminal_uncertain_path_liquidity:${evaluation.targetServerId}:${gap}`
        : terminalKnownPathRouteSelected
          ? `runner_run_support_terminal_last_chance_known_path_gap:${evaluation.targetServerId}:${gap}:${evaluation.actionId}`
          : terminalVisibleHazardFundingGap !== undefined
            ? `runner_run_support_terminal_visible_hazard_gap:${evaluation.targetServerId}:${terminalVisibleHazardFundingGap}:${evaluation.actionId}`
            : `runner_run_support_fund_concrete_gap:${evaluation.targetServerId}:${admission.reasonCode}`,
  };
}

export function runnerRunTargetCanConvertNow(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  evaluation: RunnerRunTargetEvaluation,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  // A quoted path alone does not make Archives a productive alternative.
  // Use the same payoff admission as Central discovery and funding admission.
  if (
    evaluation.accessTargetKind === "archives" &&
    evaluation.hqInspection === undefined &&
    !archivesHasVisibleKnownAgenda(input) &&
    !runnerArchivesHasQualifiedHiddenPayoff(input)
  ) {
    return false;
  }
  const terminalRemoteContestIsDirectlyMandatory =
    runnerTerminalRemoteContestIsDirectlyMandatory(input, evaluation);
  // The terminal owner already admitted this exact route, including any
  // nonlethal or probabilistic exception. It may spend the current budget.
  if (
    terminalRemoteContestIsDirectlyMandatory &&
    evaluation.creditsAfterRun >= 0
  ) {
    return true;
  }
  if (evaluation.prerunReserveQuote?.status === "blocked") {
    return false;
  }
  const allowCreditFloorOverride = runnerRunCreditFloorOverrideAllowed(
    input,
    evaluation,
  );
  if (
    evaluation.unrezzedIceRiskUnderfunded === true &&
    evaluation.creditsAfterRun <= 0 &&
    !allowCreditFloorOverride
  ) {
    return false;
  }
  const requiredPostRunReserve = runnerRunRequiredPostRunReserve(
    input,
    candidates,
    economy,
    evaluation,
  );
  return runnerRunTargetIsDirectlyConvertible({
    target: evaluation,
    economy,
    allowCreditFloorOverride:
      allowCreditFloorOverride ||
      runnerImmediatePaidAccessConversionCanUseReserve(evaluation),
    ...(requiredPostRunReserve !== undefined ? { requiredPostRunReserve } : {}),
  });
}

function runnerRunCreditFloorOverrideAllowed(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  if (
    runnerFreeCentralInformationRoutePreservesCurrentCredits(input, evaluation)
  )
    return true;
  if (!runnerRunHasExactUrgency(input, evaluation)) return false;
  if (evaluation.accessTargetKind === "remote" && evaluation.scoreThreat) {
    return (
      input.playerView.opponent.credits <= 1 ||
      runnerGuaranteedUrgentRemoteCanSpendToZero(evaluation)
    );
  }
  return true;
}

function runnerFreeCentralInformationRoutePreservesCurrentCredits(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  const routeQuote = evaluation.routeQuote;
  return (
    (evaluation.accessTargetKind === "hq" ||
      evaluation.accessTargetKind === "rd") &&
    evaluation.pathPassability === "reachable" &&
    routeQuote !== undefined &&
    routeQuote.reachability === "guaranteed_access" &&
    routeQuote.fundingGap === 0 &&
    routeQuote.unknownIceCount === 0 &&
    routeQuote.effects.length === 0 &&
    routeQuote.conditionalReasons.length === 0 &&
    (routeQuote.conditionalRiskReasons?.length ?? 0) === 0 &&
    evaluation.creditsAfterRun >= input.playerView.own.credits &&
    evaluation.score > 0 &&
    (evaluation.recommendation === "run_now" ||
      evaluation.recommendation === "run_if_free") &&
    (evaluation.knownAccessState === "unknown" ||
      evaluation.knownAccessState === "fresh") &&
    (evaluation.unknownUnrezzedIceCount ?? 0) === 0 &&
    (evaluation.visibleIceRunHazards?.length ?? 0) === 0 &&
    (evaluation.unavoidableVisibleIceHazardCount ?? 0) === 0 &&
    evaluation.visibleTraceTagHazardUnavoidable !== true
  );
}

function runnerImmediatePaidAccessConversionCanUseReserve(
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    evaluation.runActionProjection?.sourceKind === "event" &&
    evaluation.multiaccessAvailable &&
    evaluation.pathPassability === "reachable" &&
    evaluation.recommendation === "run_now" &&
    evaluation.knownAccessState !== "known_no_current_payoff" &&
    evaluation.creditsAfterRun >= 0 &&
    (evaluation.routeQuote?.fundingGap ?? 0) === 0
  );
}

export function runnerRunRequiredPostRunReserve(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  economy: RunnerEconomyPosture,
  evaluation: RunnerRunTargetEvaluation,
): number | undefined {
  if (runnerRunCreditFloorOverrideAllowed(input, evaluation)) {
    return undefined;
  }
  if (evaluation.fundingNeed?.reason !== "post_run_floor_gap") {
    return undefined;
  }
  const remoteScoreThreat =
    evaluation.accessTargetKind === "remote" &&
    evaluation.accessPayoff === "score_threat";
  if (
    evaluation.creditsAfterRun >= input.playerView.own.credits &&
    !remoteScoreThreat
  ) {
    return undefined;
  }
  const contestReserve = remoteScoreThreat
    ? economy.creditReservePolicy.contestReserve
    : 0;
  const phaseReserve = evaluation.fundingNeed.protectedLiquidReserve;
  const requiredReserve = Math.max(phaseReserve, contestReserve);
  const reserveGap = requiredReserve - evaluation.creditsAfterRun;
  if (reserveGap <= 0) return undefined;
  if (!runnerRunHasExactUrgency(input, evaluation)) return requiredReserve;

  const remainingFundingClicks = Math.max(0, input.playerView.own.clicks - 1);
  if (remainingFundingClicks <= 0) return undefined;
  const demand = createRunnerCreditDemand({
    demandId: `run-reserve:${evaluation.actionId}`,
    sourcePlanId:
      evaluation.accessTargetKind === "remote"
        ? `runner.contest_remote:${evaluation.targetServerId}`
        : `runner.pressure_central:${evaluation.targetServerId}`,
    purpose: "foreground_plan",
    priority: "acute_hard_plan_blocker",
    hardness: "hard",
    deadline: "end_of_current_turn",
    currentCredits: input.playerView.own.credits,
    targetCredits: input.playerView.own.credits + reserveGap,
    evidence: [
      `run_reserve_target:${requiredReserve}`,
      `run_reserve_gap:${reserveGap}`,
    ],
  });
  const route = searchFundingRoutes({
    demand,
    candidates,
    remainingClicks: remainingFundingClicks,
    maxSteps: remainingFundingClicks,
    maxRoutes: 8,
  }).routes.find(
    (candidateRoute) =>
      candidateRoute.status === "covered_guaranteed" &&
      candidateRoute.horizon === "same_turn",
  );
  return route ? requiredReserve : undefined;
}

export function runnerRunHasExactUrgency(
  input: AiDecisionInput,
  evaluation: RunnerRunTargetEvaluation,
): boolean {
  return (
    evaluation.scoreThreat ||
    evaluation.accessPayoff === "agenda" ||
    evaluation.accessPayoff === "score_threat" ||
    (evaluation.targetKind === "remote" &&
      runnerTerminalContestThreat(input)?.remoteServerIds.includes(
        evaluation.targetServerId,
      ) === true)
  );
}

export function bestRunTargetsByServer(
  input: AiDecisionInput,
  economy: RunnerEconomyPosture,
  evaluations: readonly RunnerRunTargetEvaluation[],
  candidates: readonly ActionSemanticCandidate[],
): RunnerRunTargetEvaluation[] {
  const byServer = new Map<string, RunnerRunTargetEvaluation>();
  const ranks = new Map<string, number>();
  const conversionRank = (evaluation: RunnerRunTargetEvaluation): number => {
    const existing = ranks.get(evaluation.actionId);
    if (existing !== undefined) return existing;
    const rank = runnerRunTargetCanConvertNow(
      input,
      economy,
      evaluation,
      candidates,
    )
      ? 2
      : (runnerRunFundingSupport(
            input,
            economy,
            evaluation,
            evaluations,
            candidates,
          )?.routeActionIds.length ?? 0) > 0
        ? 1
        : 0;
    ranks.set(evaluation.actionId, rank);
    return rank;
  };
  for (const evaluation of evaluations) {
    const candidate = candidates.find(
      (entry) => entry.actionId === evaluation.actionId,
    );
    if (
      candidate?.semanticActionType === "play.runner_event" &&
      candidates.some(
        (entry) =>
          entry.semanticActionType === "run.start" &&
          entry.runProjectionSummary?.serverId === evaluation.targetServerId,
      ) &&
      !runnerCardRunHasVisibleDifferentialPayoff(
        input,
        candidate,
        evaluation.targetServerId,
        evaluations,
      )
    ) {
      // A variant already rejected by the run owner cannot become the
      // representative route and erase the basic run's exact support need.
      continue;
    }
    const previous = byServer.get(evaluation.targetServerId);
    const evaluationConversionRank = conversionRank(evaluation);
    const previousConversionRank = previous ? conversionRank(previous) : 0;
    const evaluationIsMandatoryTerminalContest =
      runnerTerminalRemoteContestIsDirectlyMandatory(input, evaluation);
    const previousIsMandatoryTerminalContest =
      previous !== undefined &&
      runnerTerminalRemoteContestIsDirectlyMandatory(input, previous);
    if (
      !previous ||
      (evaluationIsMandatoryTerminalContest &&
        !previousIsMandatoryTerminalContest) ||
      (evaluationIsMandatoryTerminalContest ===
        previousIsMandatoryTerminalContest &&
        (evaluationConversionRank > previousConversionRank ||
          (evaluationConversionRank === previousConversionRank &&
            evaluation.score > previous.score)))
    ) {
      byServer.set(evaluation.targetServerId, evaluation);
    }
  }
  return [...byServer.values()];
}
