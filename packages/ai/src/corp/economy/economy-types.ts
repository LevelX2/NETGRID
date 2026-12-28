import {
  CorpScoreFundingMilestone,
  CorpScorePriorityClass,
} from "../../plans/corp-score-contracts";
import { type FundingRouteSearchResult } from "../../plans/funding-route";
import type { PriorityClass } from "../../plans/plan-assessment";
import { type CorpRestrictedRezPreparation } from "../../runtime/corp-restricted-credit-reserve";

export type CorpEconomySignalBase = {
  needId: string;
  urgentForScore: boolean;
  evidenceCode: string;
};

export type CorpHostedBankInvestment = {
  actionId: string;
  stateVersion: number;
  sourceInstanceId: string;
  sourceDefinitionId: number;
  storedCredits: number;
  creditsPerLoad: number;
  targetCredits: number;
  protectedLiquidReserve: number;
  additionalLoadExecutions: number;
  canCarryAcrossTurn: boolean;
};

export type CorpEconomyFundingRouteAssessment = {
  routeId: string;
  status:
    | FundingRouteSearchResult["bestRoute"]["status"]
    | "partial_guaranteed"
    | "search_incomplete";
  reliability: FundingRouteSearchResult["bestRoute"]["reliability"];
  headActionId?: string;
  /** Same need, deadline and click budget, independently bound first actions. */
  alternatives?: {
    headActionId: string;
    routeId: string;
    projectedCredits: number;
  }[];
  evidence: string[];
  fundingProgress?: { targetCredits: number; projectedCredits: number };
  hostedCreditBankCycle?: import("@netgrid/shared").CorpHostedCreditBankCycleQuote;
  freeRezPayoutPreparation?: CorpFreeRezPayoutPreparation;
  currentTurnDefenseFunding?: {
    stateVersion: number;
    clickCost: number;
    projectedCredits: number;
  };
  scoreProtectionDrawDeferral?: {
    defenseId: string;
    stateVersion: number;
    projectedCurrentCredits: number;
  };
};

export type CorpFreeRezPayoutPreparation = {
  actionId: string;
  basicFundingActionId: string;
  campaignNeedId: string;
  stateVersion: number;
  parentPlanInstanceId: string;
  parentNeedId: string;
  sourceInstanceId: string;
  sourceDefinitionId: number;
  sourceServerId: string;
  poolCreditsOnRez: number;
  payoutCredits: number;
  payoutClicks: 1;
  setupClicks: 0 | 1;
  currentPayoutExecutions: number;
  projectedCurrentCredits: number;
};

export type CorpEconomyParentFundingSignal = CorpEconomySignalBase & {
  kind: "parent_funding";
  gap: number;
  actionIds: string[];
  /** Revalidated executor and exact need from the previous decision. */
  continuesPreviousNeed?: true;
  delegatedPriorityClass?: CorpScorePriorityClass;
  parentPriorityClass?: PriorityClass;
  immediateDefenseConversion?: boolean;
  parentPlanInstanceId?: string;
  parentPlanModuleId?: import("../../plans/plan-kernel-types").PlanModuleId;
  parentNeedId?: string;
  scoreFundingMilestone?: CorpScoreFundingMilestone;
  incrementalDefenseReserve?: {
    targetCredits: number;
    serverId: string;
    iceInstanceId: string;
  };
  fundingRouteAssessment?: CorpEconomyFundingRouteAssessment;
  restrictedCreditFunding?: import("@netgrid/shared").CorpRestrictedCreditRouteQuote[];
  restrictedCreditPreparations?: CorpRestrictedRezPreparation[];
};

export type CorpEconomyReserveSignal = CorpEconomySignalBase & {
  kind: "reserve";
  targetCredits: number;
  gap: number;
  actionIds: string[];
  priorityClass?: "P1" | "P5" | "P6";
  mandatoryCreditObligation?: { creditsDue: number; stateVersion: number };
  fundingRouteAssessment?: CorpEconomyFundingRouteAssessment;
};

export type CorpEconomyLiquidityDevelopmentSignal = CorpEconomySignalBase & {
  kind: "develop_liquidity";
  turnKey: string;
  targetCredits: number;
  currentCreditsAtRevalidation: number;
  gap: number;
  projectedCreditGain: 1;
  actionIds: [string];
  priorityClass: "P6";
  cadence: {
    kind: "remaining_turn_capacity";
    maximumConversions: number;
  };
  completion: {
    kind: "target_credits_or_no_clicks" | "remaining_turn_capacity_only";
  };
  revalidation: {
    stateVersion: number;
    status: "turn_liquidity_open";
  };
  residualCapacityOnly?: true;
};

export type CorpEconomyDevelopmentSignal = CorpEconomySignalBase & {
  kind: "develop_campaign";
  deferVoluntaryCashout?: true;
  comparisonInstall?: import("./independent-economy-install").CorpIndependentEconomyInstall;
  deferredInvestment?: import("./credit-diversion-investment").CorpCreditDiversionSetup;
  investmentAllocation?: import("./credit-diversion-investment").CorpCreditDiversionAllocation;
  deferredStart?: NonNullable<
    ReturnType<typeof import("./deferred-start-campaign").deferredStartCampaign>
  >;
  sourceInstanceId: string;
  sourceDefinitionId: number;
  phase: "install" | "advance" | "rez" | "load";
  actionIds: string[];
  restrictedCreditNeed?: {
    needId: string;
    gap: number;
    quotes: import("@netgrid/shared").CorpRestrictedCreditRouteQuote[];
  };
  startRezChoiceBinding?: {
    actionId: string;
    choiceId: string;
    selectedOptionId: string;
    observedAtStateVersion: number;
  };
  cadence: {
    kind:
      | "finite_pool"
      | "automatic_start_of_turn"
      | "unsuccessful_run"
      | "repeatable_action_income"
      | "immediate_on_rez"
      | "renewable_counter_on_rez"
      | "hosted_start_reserve"
      | "hosted_credit_bank_cycle"
      | "hosted_credit_bank_investment"
      | "credit_diversion_investment"
      | "counter_cashout_development"
      | "fixed_source_cashout"
      | "ice_sale_preparation";
    maximumSetupExecutions: 1;
  };
  liquidation?: {
    saleClicks: number;
    conditionalCredits: number;
    remainingRez: number;
    recoveryInHand: boolean;
    eligibleLayers: number;
    projectedSales: number;
    protectedSales: number;
    creditsAfterSale: number | null;
    clicksAfterSale: number | null;
    currentProtection: "preserved" | "unknown" | "blocked";
  };
  payback: {
    projectedCredits: number;
    setupCreditCost: number;
    projectedNetCredits: number;
    horizonTurns: number;
    unadjustedProjectedCredits?: number;
    projectedOpportunityCostCredits?: number;
  };
  riskAdjustment?: {
    serverId: string;
    fundedLightProtection?: true;
    protectionState:
      | "unprotected"
      | "protected_contestable"
      | "protected_not_contestable"
      | "protection_unknown";
    baselineHorizonTurns: number;
    riskAdjustedHorizonTurns: number;
    projectedPayoutExecutions: number;
    evidenceCodes: string[];
  };
  completion: {
    kind: "source_phase_reached";
    expectedState:
      | "installed_unrezzed"
      | "advancement_counter_added"
      | "installed_rezzed"
      | "hosted_credits_added";
  };
  hostedCreditBankCycle?: import("@netgrid/shared").CorpHostedCreditBankCycleQuote;
  hostedCreditBankInvestment?: CorpHostedBankInvestment;
  counterCashout?: {
    currentAdvancementCounters: number;
    targetAdvancementCounters: number;
    creditsPerCounter: number;
    projectedCashoutCredits: number;
  };
};

export type CorpEconomyImmediateOperationSignal = CorpEconomySignalBase & {
  kind: "convert_immediate_operation";
  sourceInstanceId: string;
  sourceDefinitionId: number;
  actionIds: [string];
  conversion: {
    clickCost: number;
    creditCost: number;
    grossLiquidCreditGain: number;
    netLiquidCreditGain: number;
    cardsDrawn: number;
    cardsConsumed: 0 | 1;
    netHandDelta: number;
    payoutMode: "fixed";
    reliability: "guaranteed";
    source: "legal_action_payload";
  };
  cadence: {
    kind: "single_action";
    maximumConversions: 1;
  };
  completion: {
    kind: "source_consumed";
  };
};

export type CorpEconomyVisibleCardWithdrawalSignal = CorpEconomySignalBase & {
  kind: "convert_visible_card_payout";
  sourceInstanceId: string;
  sourceDefinitionId: number;
  sourceZone: "installed_root" | "score_area";
  actionIds: [string];
  withdrawalCampaign?: {
    remainingPoolCredits: number;
    projectedPayoutExecutions: number;
    projectedNetCredits: number;
    horizonTurns: number;
    evidenceCodes: string[];
  };
  conversion: {
    clickCost: number;
    creditCost: number;
    grossLiquidCreditGain: number;
    netLiquidCreditGain: number;
    cardsDrawn: 0;
    cardsConsumed: 0;
    netHandDelta: 0;
    payoutMode: "fixed" | "all_available";
    reliability: "guaranteed";
    source: "legal_action_payload";
    payoutSource:
      | "hosted_credit_pool"
      | "advancement_counter_cashout"
      | "renewable_source_counter"
      | "repeatable_action_income"
      | "fixed_source_cashout";
    hostedCreditTakeMode?: "up_to_amount_if_available" | "all";
  };
  cadence: {
    kind: "single_action_revalidate";
    maximumConversions: 1;
  };
  completion: {
    kind: "source_pool_revalidated";
  };
};

export type CorpEconomyOperationThresholdSignal = CorpEconomySignalBase & {
  kind: "prepare_immediate_operation";
  sourceInstanceId: string;
  sourceDefinitionId: number;
  actionIds: string[];
  funding: {
    actionId: string;
    creditsAfterFunding: number;
    payout?: CorpEconomyVisibleCardWithdrawalSignal;
  }[];
  threshold: {
    currentCredits: number;
    operationCreditCost: number;
    fundingGap: number;
  };
  futureConversion: {
    strategicEconomyValue: number;
    classification: "reviewed_pure_burst_economy_operation";
    evidenceSource: "reviewed_strategic_hint";
  };
  cadence: {
    kind: "single_funding_action";
    maximumConversions: 1;
  };
  completion: {
    kind: "operation_becomes_legal";
  };
};

export type CorpEconomyStartRezChoiceSignal = CorpEconomySignalBase & {
  kind: "resolve_start_rez_choice";
  actionIds: [string];
  choiceId: string;
  selectedOptionId: "pass";
  observedAtStateVersion: number;
  optionIds: string[];
};

export type CorpEconomyOptionalActionCapacitySignal = CorpEconomySignalBase & {
  kind: "resolve_optional_action_capacity_offer";
  sourceInstanceId: string;
  sourceDefinitionId: number;
  actionIds: [string];
  decision: "accept" | "decline";
  rejectedActionId?: string;
  restriction:
    | "unrestricted"
    | "install_only"
    | "program_install_only"
    | "run_only";
  allowedActionTypes: string[];
  followupActionCapacity: number;
  observedAtStateVersion: number;
  completion: {
    kind: "offer_consumed";
  };
};

export type CorpEconomyNormalAdvanceSignal = CorpEconomySignalBase & {
  kind: "resolve_normal_advance_reward";
  normalAdvanceChoice: import("../normal-advance-choice").NormalAdvanceChoiceBinding;
  actionIds: [string];
};

export type CorpEconomyReserveWithdrawalSignal = CorpEconomySignalBase & {
  kind: "resolve_reserve_withdrawal";
  actionIds: [string];
  reserveWithdrawal: import("../hosted-credit-withdrawal-choice").ReserveWithdrawalBinding;
};

export type CorpEconomyAutomaticRunIncomeSignal = CorpEconomySignalBase & {
  kind: "resolve_automatic_run_income";
  actionIds: [string];
  automaticIncome: import("./automatic-run-income-choice").AutomaticRunIncomeBinding;
};
export type CorpEconomyNeedSignal =
  | CorpEconomyAutomaticRunIncomeSignal
  | CorpEconomyReserveWithdrawalSignal
  | CorpEconomyNormalAdvanceSignal
  | CorpEconomyIncomeRepairSignal
  | CorpEconomyParentFundingSignal
  | CorpEconomyReserveSignal
  | CorpEconomyLiquidityDevelopmentSignal
  | CorpEconomyDevelopmentSignal
  | CorpEconomyImmediateOperationSignal
  | CorpEconomyVisibleCardWithdrawalSignal
  | CorpEconomyOperationThresholdSignal
  | CorpEconomyStartRezChoiceSignal
  | CorpEconomyOptionalActionCapacitySignal;

export type CorpEconomyIncomeRepairSignal = CorpEconomySignalBase & {
  kind: "restore_income";
  sourceInstanceId: string;
  sourceDefinitionId: number;
  actionIds: [string];
  status: "restore_income" | "deferred";
  improvement: number;
  reserveDraw?: true;
  quote: import("@netgrid/shared").MaintenanceIncomeRepairQuote;
};

export type EconomyState = {
  kind: "economy";
  signal: CorpEconomyNeedSignal;
  investmentGainContinuation?: import("./investment-gain-continuation").CorpInvestmentGainContinuation;
  liquidGainContinuation?: import("./liquid-gain-continuation").CorpLiquidGainContinuation;
};
