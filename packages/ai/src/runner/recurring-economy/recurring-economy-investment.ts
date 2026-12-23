import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import type { RunnerPreparedRunOpportunity } from "./recurring-economy-types";

export type RunnerRecurringEconomyRunDecision = Readonly<{
  decision: "wait" | "allow_run" | "preempt_for_urgent_run";
  bestVisibleRunPayoff: number;
  evidenceCodes: string[];
}>;

export type RunnerRestrictedRunEconomyInvestmentDecision = Readonly<{
  decision: "install" | "hold";
  priorityClass: "P4" | "P5";
  value: number;
  projectedBreakEvenRuns: number;
  evidenceCodes: string[];
}>;

export function assessRunnerRestrictedRunEconomyInvestment(params: {
  engineLineActive: boolean;
  providerMatches: boolean;
  installedCompatibleBreakerCount: number;
  installCost: number;
  recurringCredits: number;
  initialCredits?: number;
  opensRequiredPayment?: boolean;
  clicksRemaining: number;
  runnerDeckCount: number;
  urgentRunAvailable: boolean;
  productiveCentralRunAvailable: boolean;
}): RunnerRestrictedRunEconomyInvestmentDecision {
  const projectedBreakEvenRuns =
    params.recurringCredits > 0
      ? Math.ceil(
          Math.max(0, params.installCost - (params.initialCredits ?? 0)) /
            params.recurringCredits,
        )
      : Number.POSITIVE_INFINITY;
  const evidenceCodes = [
    ...(params.opensRequiredPayment
      ? ["runner_opens_missing_stealth_payment"]
      : []),
    ...(params.initialCredits
      ? [
          `runner_restricted_run_economy_initial_credits:${params.initialCredits}`,
        ]
      : []),
    `runner_restricted_run_economy_engine_line_active:${params.engineLineActive}`,
    `runner_restricted_run_economy_provider_matches:${params.providerMatches}`,
    `runner_restricted_run_economy_compatible_breakers:${params.installedCompatibleBreakerCount}`,
    `runner_restricted_run_economy_install_cost:${params.installCost}`,
    `runner_restricted_run_economy_recurring_credits:${params.recurringCredits}`,
    `runner_restricted_run_economy_break_even_runs:${Number.isFinite(projectedBreakEvenRuns) ? projectedBreakEvenRuns : "unknown"}`,
  ];
  const install =
    (params.opensRequiredPayment ||
      (params.engineLineActive && params.providerMatches)) &&
    params.installedCompatibleBreakerCount > 0 &&
    params.installCost >= 0 &&
    params.recurringCredits > 0 &&
    (params.opensRequiredPayment ||
      (projectedBreakEvenRuns <= 3 &&
        params.runnerDeckCount > projectedBreakEvenRuns)) &&
    params.clicksRemaining >= 2 &&
    !params.urgentRunAvailable &&
    !params.productiveCentralRunAvailable;
  if (!install) {
    return {
      decision: "hold",
      priorityClass: "P5",
      value: 0,
      projectedBreakEvenRuns,
      evidenceCodes: [
        "runner_restricted_run_economy_install_deferred",
        ...evidenceCodes,
        ...(params.installedCompatibleBreakerCount === 0
          ? [
              "runner_restricted_run_economy_requires_installed_compatible_breaker",
            ]
          : []),
        ...(params.urgentRunAvailable
          ? ["runner_restricted_run_economy_yields_to_urgent_run"]
          : []),
        ...(params.productiveCentralRunAvailable
          ? ["runner_restricted_run_economy_yields_to_productive_central_run"]
          : []),
      ],
    };
  }
  return {
    decision: "install",
    priorityClass: "P4",
    value:
      200 +
      params.recurringCredits * 60 +
      Math.min(2, params.installedCompatibleBreakerCount) * 20 -
      params.installCost * 10,
    projectedBreakEvenRuns,
    evidenceCodes: [
      "runner_restricted_run_economy_install_ready",
      ...evidenceCodes,
    ],
  };
}

export function assessRunnerRecurringEconomyRunHorizon(params: {
  runTargets: readonly RunnerRunTargetEvaluation[];
  legalRunActionIds: ReadonlySet<string>;
  preparedRunOpportunities: readonly RunnerPreparedRunOpportunity[];
  runnerAgendaPoints: number;
  opponentAgendaPoints: number;
  agendaPointsToWin: number;
  installCost: number;
  futureValueAtRisk: number;
  realizedValue: number;
  payoutStillUnrealized: boolean;
}): RunnerRecurringEconomyRunDecision {
  const reachable = params.runTargets.filter(
    (target) =>
      target.pathPassability === "reachable" &&
      params.legalRunActionIds.has(target.actionId),
  );
  reachable.sort(
    (left, right) =>
      right.score - left.score || left.actionId.localeCompare(right.actionId),
  );
  const best = reachable[0];
  const bestVisibleRunPayoff = best?.score ?? 0;
  // A preparation can make a run available without a legal run head yet.
  const prepared = params.preparedRunOpportunities.find((route) => route.ready);
  const terminalPreparation = params.preparedRunOpportunities.find(
    (route) => route.ready && route.terminal,
  );
  const opponentMatchpointRunPressure =
    params.opponentAgendaPoints >= params.agendaPointsToWin - 2 &&
    (best !== undefined || prepared !== undefined);
  const urgentRun = reachable.find(
    (target) =>
      target.scoreThreat ||
      target.accessPayoff === "agenda" ||
      target.accessPayoff === "score_threat" ||
      (params.runnerAgendaPoints >= params.agendaPointsToWin - 2 &&
        target.recommendation === "run_now"),
  );
  const preemptingRun =
    urgentRun ?? (opponentMatchpointRunPressure ? best : undefined);
  const preemptingPreparation =
    terminalPreparation ?? (opponentMatchpointRunPressure ? prepared : undefined);
  if (preemptingRun || preemptingPreparation) {
    return {
      decision: "preempt_for_urgent_run",
      bestVisibleRunPayoff,
      evidenceCodes: [
        ...(preemptingRun
          ? [`runner_recurring_economy_preempting_run_action:${preemptingRun.actionId}`]
          : [
              `runner_recurring_economy_preempting_preparation_action:${preemptingPreparation!.actionId}`,
              `runner_recurring_economy_prepared_run_parent:${preemptingPreparation!.parentPlanInstanceId}:${preemptingPreparation!.serverId}`,
            ]),
        `runner_recurring_economy_preempting_run_payoff:${preemptingRun?.accessPayoff ?? "unknown"}`,
        ...(opponentMatchpointRunPressure
          ? ["runner_recurring_economy_preempting_opponent_matchpoint"]
          : []),
      ],
    };
  }
  const valuableAfterPayout =
    !params.payoutStillUnrealized &&
    best !== undefined &&
    best.recommendation === "run_now" &&
    best.score > params.futureValueAtRisk * 100;
  if (valuableAfterPayout) {
    return {
      decision: "allow_run",
      bestVisibleRunPayoff,
      evidenceCodes: [
        `runner_recurring_economy_allowed_run_action:${best.actionId}`,
        `runner_recurring_economy_run_value_exceeds_future_value:${best.score}:${params.futureValueAtRisk * 100}`,
      ],
    };
  }
  const finiteInvestmentHorizonRecouped =
    (best !== undefined || prepared !== undefined) &&
    params.realizedValue >= params.installCost + params.futureValueAtRisk * 2;
  if (finiteInvestmentHorizonRecouped) {
    return {
      decision: "allow_run",
      bestVisibleRunPayoff,
      evidenceCodes: [
        ...(best
          ? [`runner_recurring_economy_allowed_run_action:${best.actionId}`]
          : [
              `runner_recurring_economy_allowed_preparation_action:${prepared!.actionId}`,
              `runner_recurring_economy_prepared_run_parent:${prepared!.parentPlanInstanceId}:${prepared!.serverId}`,
            ]),
        `runner_recurring_economy_investment_horizon_recouped:${params.realizedValue}:${params.installCost + params.futureValueAtRisk * 2}`,
      ],
    };
  }
  return {
    decision: "wait",
    bestVisibleRunPayoff,
    evidenceCodes: [
      params.payoutStillUnrealized
        ? "runner_recurring_economy_first_payout_not_realized"
        : "runner_recurring_economy_future_payout_beats_visible_run",
    ],
  };
}
