import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type { PriorityClass } from "../../plans/plan-assessment";
import type {
  CorpEconomyNeedSignal,
  CorpEconomyImmediateOperationSignal,
  CorpEconomyVisibleCardWithdrawalSignal,
  CorpEconomyOperationThresholdSignal,
} from "./economy-types";

export function corpEconomyPriorityClass(
  signal: CorpEconomyNeedSignal,
): PriorityClass {
  if (
    signal.kind === "develop_campaign" &&
    (signal.liquidation ||
      signal.comparisonInstall ||
      signal.deferredInvestment ||
      signal.investmentAllocation ||
      (signal.deferredStart && signal.phase === "install"))
  )
    return "P6";
  if (signal.kind === "restore_income")
    return signal.reserveDraw && signal.quote.currentCost.credits === 0
      ? "P4"
      : "P5";
  if (
    signal.kind === "develop_campaign" &&
    signal.phase === "rez" &&
    signal.cadence.kind === "fixed_source_cashout" &&
    signal.deferVoluntaryCashout
  )
    return "P5";
  if (
    signal.kind === "develop_campaign" &&
    signal.cadence.kind === "repeatable_action_income" &&
    signal.payback.projectedNetCredits === 0
  )
    return "P5";
  if (signal.kind === "parent_funding")
    return signal.delegatedPriorityClass ?? signal.parentPriorityClass ?? "P5";
  if (
    signal.kind === "develop_campaign" &&
    (signal.cadence.kind === "hosted_start_reserve" ||
      signal.cadence.kind === "hosted_credit_bank_cycle" ||
      signal.cadence.kind === "hosted_credit_bank_investment")
  )
    return "P4";
  if (signal.kind === "convert_immediate_operation") return "P4";
  // Scored, repeatable income competes with the basic credit for residual
  // capacity. A concrete funding route inherits the priority of its parent.
  if (signal.kind === "convert_visible_card_payout")
    return signal.sourceZone === "score_area" &&
      signal.conversion.payoutSource === "repeatable_action_income"
      ? "P6"
      : "P4";
  if (signal.kind === "prepare_immediate_operation") return "P4";
  if (signal.kind === "develop_liquidity") return "P6";
  if (
    signal.kind === "resolve_reserve_withdrawal" ||
    signal.kind === "resolve_automatic_run_income"
  )
    return "P3";
  if (signal.kind === "resolve_normal_advance_reward") return "P3";
  if (signal.kind === "resolve_start_rez_choice") return "P3";
  if (signal.kind === "resolve_optional_action_capacity_offer") return "P4";
  if (signal.kind === "reserve" && signal.priorityClass)
    return signal.priorityClass;
  if (
    signal.kind === "develop_campaign" &&
    signal.phase === "rez" &&
    signal.cadence.kind === "immediate_on_rez"
  )
    return "P3";
  if (
    signal.kind === "develop_campaign" &&
    signal.phase === "rez" &&
    (signal.cadence.kind === "finite_pool" ||
      signal.cadence.kind === "repeatable_action_income" ||
      signal.cadence.kind === "automatic_start_of_turn" ||
      signal.cadence.kind === "unsuccessful_run")
  )
    return "P4";
  if (
    signal.kind === "develop_campaign" &&
    signal.phase === "rez" &&
    (signal.cadence.kind === "counter_cashout_development" ||
      signal.cadence.kind === "renewable_counter_on_rez" ||
      signal.cadence.kind === "fixed_source_cashout")
  )
    return "P4";
  return "P5";
}

export function economyImmediateOperationStepValue(
  signal: CorpEconomyImmediateOperationSignal,
  debt: number,
): number {
  const debtPaid = settleCorpCreditGainDebt(
    signal.conversion.grossLiquidCreditGain,
    debt,
  ).intercepted;
  return (
    (signal.conversion.netLiquidCreditGain -
      debtPaid +
      signal.conversion.cardsDrawn) *
    20
  );
}

export function economyVisibleCardPayoutStepValue(
  signal: CorpEconomyVisibleCardWithdrawalSignal,
  debt: number,
): number {
  const debtPaid = settleCorpCreditGainDebt(
    signal.conversion.grossLiquidCreditGain,
    debt,
  ).intercepted;
  return (
    (signal.withdrawalCampaign?.projectedNetCredits ??
      signal.conversion.netLiquidCreditGain - debtPaid) *
      20 +
    (signal.conversion.payoutSource === "renewable_source_counter" &&
    debtPaid === 0
      ? 20
      : 0)
  );
}

export function economyOperationThresholdStepValue(
  signal: CorpEconomyOperationThresholdSignal,
  funding?: CorpEconomyOperationThresholdSignal["funding"][number],
): number {
  const value = 50 + signal.futureConversion.strategicEconomyValue * 10;
  // Only like-for-like income gets the extra liquid value. Drawing down a
  // bank, consuming a marker or trashing the source changes the comparison.
  const source = funding?.payout?.conversion;
  if (
    !funding ||
    source?.payoutSource !== "repeatable_action_income" ||
    source.creditCost !== 0 ||
    source.clickCost !== 1
  )
    return value;
  return (
    value +
    (funding.creditsAfterFunding - signal.threshold.operationCreditCost) * 20
  );
}

export function economyAssessmentValue(
  signal: CorpEconomyNeedSignal,
  debt: number,
): number {
  if (signal.kind === "restore_income") return signal.improvement;
  if (signal.kind === "parent_funding" && signal.restrictedCreditFunding) {
    return signal.gap * 20;
  }
  if (signal.kind === "develop_liquidity") return -9_999;
  if (signal.kind === "convert_immediate_operation")
    return economyImmediateOperationStepValue(signal, debt);
  if (signal.kind === "convert_visible_card_payout")
    return economyVisibleCardPayoutStepValue(signal, debt);
  if (signal.kind === "prepare_immediate_operation") {
    return economyOperationThresholdStepValue(signal);
  }
  if (signal.kind === "resolve_automatic_run_income")
    return 100 + signal.automaticIncome.poolGain * 20;
  if (signal.kind === "resolve_reserve_withdrawal")
    return signal.reserveWithdrawal.amount * 20;
  if (signal.kind === "resolve_normal_advance_reward") return 100;
  if (signal.kind === "resolve_start_rez_choice") return 1;
  if (signal.kind === "resolve_optional_action_capacity_offer")
    return signal.decision === "accept" ? 100 : 1;
  if (signal.kind === "develop_campaign") {
    return Math.max(
      1,
      (signal.investmentAllocation?.incrementalConditionalCredits ??
        signal.deferredInvestment?.conditionalNetCredits ??
        signal.deferredStart?.conditionalNetCredits ??
        signal.payback.projectedNetCredits) * 20,
    );
  }
  if (signal.kind === "reserve") return 100 + signal.gap * 20;
  if (signal.needId.startsWith("punish-funding:")) {
    return 1_000 + signal.gap * 20;
  }
  const readinessValue = signal.scoreFundingMilestone
    ? 320
    : signal.delegatedPriorityClass || signal.parentPriorityClass
      ? 300
      : signal.immediateDefenseConversion
        ? 180
        : 100;
  return Math.max(1, readinessValue - signal.gap * 20);
}
