import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";

import { corpRemoteContestabilityAssessment } from "../defense/corp-remote-contestability";

export type CorpEconomyAssetPaybackRisk = Readonly<{
  serverId: string;
  protectionState:
    | "unprotected"
    | "protected_contestable"
    | "protected_not_contestable"
    | "protection_unknown";
  baselineHorizonTurns: number;
  riskAdjustedHorizonTurns: number;
  projectedPayoutExecutions: number;
  projectedPayoutsByTurn?: readonly number[];
  projectedExhaustion?: {
    turnsFromNow: number;
    remainingFlexibleClicks: number;
  };
  unadjustedProjectedCredits: number;
  unadjustedProjectedNetCredits: number;
  projectedCredits: number;
  setupCreditCost: number;
  projectedOpportunityCostCredits: number;
  projectedNetCredits: number;
  evidenceCodes: string[];
}>;

export function assessCorpEconomyAssetPayback(params: {
  input: AiDecisionInput;
  serverId: string;
  cadence:
    | "finite_pool"
    | "automatic_start_of_turn"
    | "unsuccessful_run"
    | "repeatable_action_income";
  baselineHorizonTurns: number;
  finitePoolCredits: number;
  payoutCreditsPerExecution: number;
  payoutActionCost: number;
  setupCreditCost: number;
  setupActionCost: number;
  reservedNextTurnClicks?: number;
  /** Engine-bound request at an actual current start; other payouts are forecasts. */
  currentStartPayoutCredits?: number;
}): CorpEconomyAssetPaybackRisk | undefined {
  const numeric = [
    params.baselineHorizonTurns,
    params.finitePoolCredits,
    params.payoutCreditsPerExecution,
    params.payoutActionCost,
    params.setupCreditCost,
    params.setupActionCost,
    params.reservedNextTurnClicks ?? 0,
    params.currentStartPayoutCredits ?? 0,
  ];
  if (
    !numeric.every((value) => Number.isSafeInteger(value) && value >= 0) ||
    params.baselineHorizonTurns <= 0 ||
    params.payoutCreditsPerExecution <= 0 ||
    (params.currentStartPayoutCredits !== undefined &&
      (params.cadence !== "automatic_start_of_turn" ||
        params.currentStartPayoutCredits > params.payoutCreditsPerExecution)) ||
    (params.cadence === "repeatable_action_income" &&
      params.payoutActionCost === 0)
  ) {
    return undefined;
  }
  const server = params.input.playerView.servers.find(
    (candidate) => candidate.id === params.serverId,
  );
  const contestability = server?.ice.length
    ? corpRemoteContestabilityAssessment(params.input, params.serverId)
    : undefined;
  const protectionState =
    !server || server.ice.length === 0
      ? ("unprotected" as const)
      : contestability?.contestable === false
        ? ("protected_not_contestable" as const)
        : contestability?.contestable === true
          ? ("protected_contestable" as const)
          : ("protection_unknown" as const);
  const passive =
    params.cadence === "automatic_start_of_turn" ||
    params.cadence === "unsuccessful_run";
  // Run income remains conditional on an opponent attack; never current funding.
  // Require already active ICE, so setup cannot spend the protection it assumes.
  if (
    params.cadence === "unsuccessful_run" &&
    (!server?.ice.length ||
      server.ice.some((ice) => !ice.rezzed || ice.maintenance))
  )
    return;
  const riskAdjustedHorizonTurns = Math.max(
    params.currentStartPayoutCredits !== undefined ? 1 : 0,
    protectionState === "protected_not_contestable"
      ? params.baselineHorizonTurns
      : !passive
        ? Math.min(1, params.baselineHorizonTurns)
        : 0,
  );
  const currentPayoutActionCapacity = Math.max(
    0,
    params.input.playerView.own.clicks - params.setupActionCost,
  );
  // Forecast only the Engine-quoted flexible clicks in the selected horizon.
  const clicksByTurn = [
    currentPayoutActionCapacity,
    ...(params.input.playerView.own.corpFutureFlexibleClicks ?? []).map(
      (clicks, index) =>
        index === 0
          ? Math.max(0, clicks - (params.reservedNextTurnClicks ?? 0))
          : clicks,
    ),
  ];
  const maximumFinitePoolExecutions =
    params.cadence === "finite_pool"
      ? Math.ceil(params.finitePoolCredits / params.payoutCreditsPerExecution)
      : params.cadence === "repeatable_action_income"
        ? Math.floor(
            clicksByTurn
              .slice(0, params.baselineHorizonTurns)
              .reduce((sum, n) => sum + n, 0) / params.payoutActionCost,
          )
        : params.baselineHorizonTurns;
  const currentPayoutExecutionCapacity =
    params.payoutActionCost === 0
      ? maximumFinitePoolExecutions
      : Math.floor(currentPayoutActionCapacity / params.payoutActionCost);
  const payoutsByTurn = (horizon: number) => {
    let remaining = maximumFinitePoolExecutions;
    return clicksByTurn.slice(0, horizon).map((clicks) => {
      const payouts =
        params.payoutActionCost === 0
          ? remaining
          : Math.min(remaining, Math.floor(clicks / params.payoutActionCost));
      remaining -= payouts;
      return payouts;
    });
  };
  const count = (payouts: readonly number[]) =>
    payouts.reduce((sum, executions) => sum + executions, 0);
  const projectedPayoutsByTurn = !passive
    ? payoutsByTurn(riskAdjustedHorizonTurns)
    : undefined;
  const automaticExecutions = (horizon: number) =>
    params.currentStartPayoutCredits === undefined
      ? horizon
      : Math.max(0, horizon - 1) + Number(params.currentStartPayoutCredits > 0);
  const unadjustedPayoutExecutions = !passive
    ? count(payoutsByTurn(params.baselineHorizonTurns))
    : automaticExecutions(params.baselineHorizonTurns);
  const projectedPayoutExecutions = projectedPayoutsByTurn
    ? count(projectedPayoutsByTurn)
    : automaticExecutions(riskAdjustedHorizonTurns);
  const exhaustionTurn =
    projectedPayoutsByTurn?.reduce(
      (lastTurn, payouts, turn) => (payouts > 0 ? turn : lastTurn),
      -1,
    ) ?? -1;
  const unadjustedGrossCredits =
    params.currentStartPayoutCredits !== undefined
      ? params.currentStartPayoutCredits +
        Math.max(0, params.baselineHorizonTurns - 1) *
          params.payoutCreditsPerExecution
      : params.cadence === "finite_pool"
        ? Math.min(
            params.finitePoolCredits,
            unadjustedPayoutExecutions * params.payoutCreditsPerExecution,
          )
        : unadjustedPayoutExecutions * params.payoutCreditsPerExecution;
  const projectedGrossCredits =
    params.currentStartPayoutCredits !== undefined &&
    params.cadence === "automatic_start_of_turn"
      ? params.currentStartPayoutCredits +
        Math.max(0, riskAdjustedHorizonTurns - 1) *
          params.payoutCreditsPerExecution
      : params.cadence === "finite_pool"
        ? Math.min(
            params.finitePoolCredits,
            projectedPayoutExecutions * params.payoutCreditsPerExecution,
          )
        : projectedPayoutExecutions * params.payoutCreditsPerExecution;
  const debt = params.input.playerView.own.corpCreditGainDebt ?? 0;
  const projectedSettlement = settleCorpCreditGainDebt(
    projectedGrossCredits,
    debt,
  );
  const projectedCredits = projectedSettlement.poolGain;
  const unadjustedProjectedCredits = settleCorpCreditGainDebt(
    unadjustedGrossCredits,
    debt,
  ).poolGain;
  const projectedOpportunityCostCredits =
    params.setupActionCost +
    projectedPayoutExecutions * params.payoutActionCost;
  const projectedNetCredits =
    projectedCredits - params.setupCreditCost - projectedOpportunityCostCredits;
  return {
    serverId: params.serverId,
    protectionState,
    baselineHorizonTurns: params.baselineHorizonTurns,
    riskAdjustedHorizonTurns,
    projectedPayoutExecutions,
    ...(projectedPayoutsByTurn ? { projectedPayoutsByTurn } : {}),
    ...(params.cadence === "finite_pool" &&
    projectedPayoutsByTurn &&
    exhaustionTurn >= 0 &&
    projectedPayoutExecutions === maximumFinitePoolExecutions
      ? {
          projectedExhaustion: {
            turnsFromNow: exhaustionTurn,
            remainingFlexibleClicks:
              clicksByTurn[exhaustionTurn]! -
              projectedPayoutsByTurn[exhaustionTurn]! * params.payoutActionCost,
          },
        }
      : {}),
    unadjustedProjectedCredits,
    unadjustedProjectedNetCredits:
      unadjustedProjectedCredits -
      params.setupCreditCost -
      params.setupActionCost -
      unadjustedPayoutExecutions * params.payoutActionCost,
    projectedCredits,
    setupCreditCost: params.setupCreditCost,
    projectedOpportunityCostCredits,
    projectedNetCredits,
    evidenceCodes: [
      ...(params.cadence === "unsuccessful_run"
        ? [
            "corp_income_conditional_on_local_unsuccessful_run",
            "corp_income_forecast_at_most_one_per_turn",
          ]
        : []),
      `corp_economy_asset_server:${params.serverId}`,
      `corp_economy_asset_protection:${protectionState}`,
      `corp_economy_asset_baseline_horizon:${params.baselineHorizonTurns}`,
      `corp_economy_asset_risk_adjusted_horizon:${riskAdjustedHorizonTurns}`,
      `corp_economy_asset_current_payout_action_capacity:${currentPayoutActionCapacity}`,
      `corp_economy_asset_current_payout_execution_capacity:${currentPayoutExecutionCapacity}`,
      `corp_economy_asset_payout_executions:${projectedPayoutExecutions}`,
      ...(projectedPayoutsByTurn
        ? [
            `corp_economy_asset_payouts_by_turn:${projectedPayoutsByTurn.join(",")}`,
          ]
        : []),
      `corp_economy_asset_unadjusted_credits:${unadjustedProjectedCredits}`,
      `corp_economy_asset_projected_credits:${projectedCredits}`,
      ...(projectedSettlement.intercepted > 0
        ? [
            `corp_economy_asset_projected_debt_paid:${projectedSettlement.intercepted}`,
          ]
        : []),
      `corp_economy_asset_opportunity_cost:${projectedOpportunityCostCredits}`,
      ...(contestability?.evidence ?? []),
    ],
  };
}
