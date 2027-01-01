import { independentEconomyInstall } from "./independent-economy-install";
import { currentCreditDiversionAllocation } from "./credit-diversion-investment";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { exactCreditDelta } from "../../plans/turn-projection";
import { corpExactCurrentBasicLiquidCreditCandidate } from "./economy-domain-signals";
import {
  currentCorpRenewableCounterPayout,
  currentCorpRenewableCounterRez,
} from "./renewable-source-counter-payout";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { currentRepairDraw } from "../../actions/maintenance-reserve";
import { automaticRunIncomeFacts } from "./automatic-run-income-choice";
import {
  economyImmediateOperationStepValue,
  economyVisibleCardPayoutStepValue,
  economyOperationThresholdStepValue,
} from "./economy-evaluation";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import { reserveLoadFacts } from "./hosted-credit-reserve-facts";
import { reserveWithdrawalFacts } from "../hosted-credit-withdrawal-choice";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { basicCorpPoolGain } from "../../runtime/corp-basic-credit-facts";
import { currentLegalActionResourceCost } from "../../runtime/visible-action-facts";
import { currentIncomeRepairQuote } from "../../actions/maintenance-income-repair-facts";
import { isRemoteServerId } from "@netgrid/shared";
import {
  candidateTargetIds,
  exactBasicLiquidCreditCandidate,
} from "../../actions/action-candidate-facts";
import type { CorpHostedBankFundingWindowContext } from "./hosted-credit-bank-cycle";

import { corpHostedBankLoadMatches } from "./hosted-credit-bank-facts";
import { corpFreeRezPayoutPreparation } from "./free-rez-payout-preparation";
import { assessCorpIceLiquidation } from "../defense/corp-ice-liquidation";
import { corpRezHostedCreditPayoutProfile } from "../../runtime/corp-canonical-credit-facts";

import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  corpHostedBankCycleForParentFunding,
  currentCorpHostedBankCycleQuotes,
} from "./hosted-credit-bank-cycle";
import { domain } from "../../plans/corp-core-module-support";
import { createCreditDemand } from "../../plans/credit-demand";
import {
  searchFundingRoutes,
  uncoveredFundingRouteId,
} from "../../plans/funding-route";
import type { PlanInstance } from "../../plans/plan-kernel-types";
import type {
  PlanMaterialization,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  CorpEconomyDevelopmentSignal,
  CorpEconomyFundingRouteAssessment,
  CorpEconomyImmediateOperationSignal,
  CorpEconomyNeedSignal,
  CorpEconomyOptionalActionCapacitySignal,
  CorpEconomyParentFundingSignal,
  CorpEconomyReserveSignal,
  CorpEconomyVisibleCardWithdrawalSignal,
} from "./economy-types";

export function corpEconomyActionIsOwned(
  candidate: ActionSemanticCandidate,
): boolean {
  return immediateCorpLiquidCreditGain(candidate) > 0;
}

export function economyCandidates(
  context: PlanSchedulerContext,
  signal: CorpEconomyNeedSignal,
): PlanMaterialization["candidates"] {
  if (signal.kind === "resolve_automatic_run_income") {
    const f = automaticRunIncomeFacts(context.input);
    return f &&
      f.action.actionId === signal.automaticIncome.actionId &&
      f.optionsFingerprint === signal.automaticIncome.optionsFingerprint
      ? context.actionCandidates
          .filter((c) => c.actionId === f.action.actionId)
          .map((candidate) => ({
            candidate,
            stepValue: 100 + signal.automaticIncome.poolGain * 20,
          }))
      : [];
  }
  if (signal.kind === "resolve_reserve_withdrawal") {
    const f = reserveWithdrawalFacts(context.input);
    return f &&
      f.action.actionId === signal.actionIds[0] &&
      f.choice.choiceId === signal.reserveWithdrawal.choiceId &&
      context.input.playerView.stateVersion ===
        signal.reserveWithdrawal.stateVersion
      ? context.actionCandidates
          .filter(
            (c) =>
              c.actionId === f.action.actionId &&
              c.semanticActionType === "choice.resolve",
          )
          .map((candidate) => ({
            candidate,
            stepValue: signal.reserveWithdrawal.amount * 20,
          }))
      : [];
  }
  if (signal.kind === "resolve_normal_advance_reward")
    return context.actionCandidates
      .filter(
        (c) =>
          c.actionId === signal.normalAdvanceChoice.actionId &&
          c.semanticActionType === "choice.resolve",
      )
      .map((candidate) => ({ candidate, stepValue: 100 }));
  if (signal.kind === "restore_income") {
    if (signal.status !== "restore_income") return [];
    const candidate = context.actionCandidates.find(
      (c) => c.actionId === signal.actionIds[0],
    );
    if (!candidate) return [];
    const action = currentLegalActionsById(context.input).get(
      candidate.actionId,
    );
    const quote = action && currentIncomeRepairQuote(context.input, action);
    return action &&
      quote &&
      currentRepairDraw(context.input, action) === !!signal.reserveDraw &&
      JSON.stringify(quote) === JSON.stringify(signal.quote)
      ? [{ candidate, stepValue: signal.improvement }]
      : [];
  }
  if (
    signal.kind === "parent_funding" &&
    signal.fundingRouteAssessment?.freeRezPayoutPreparation
  ) {
    const current = corpFreeRezPayoutPreparation(
      context.input,
      context.actionCandidates,
      signal,
      signal.fundingRouteAssessment?.freeRezPayoutPreparation
        .basicFundingActionId,
      domain(context).economyNeeds.filter(
        (s): s is CorpEconomyDevelopmentSignal => s.kind === "develop_campaign",
      ),
    );
    if (
      !current ||
      JSON.stringify(current) !==
        JSON.stringify(signal.fundingRouteAssessment?.freeRezPayoutPreparation)
    )
      return [];
    return context.actionCandidates
      .filter((c) => c.actionId === current.actionId)
      .map((candidate) => ({
        candidate,
        stepValue: Math.min(signal.gap, current.payoutCredits) * 10,
      }));
  }
  if (
    signal.kind === "parent_funding" &&
    signal.fundingRouteAssessment?.hostedCreditBankCycle
  ) {
    const quote = currentCorpHostedBankCycleQuotes(context.input).find(
      (q) =>
        JSON.stringify(q) ===
        JSON.stringify(signal.fundingRouteAssessment?.hostedCreditBankCycle),
    );
    return quote
      ? context.actionCandidates
          .filter((c) => c.actionId === quote.actionId)
          .map((candidate) => ({
            candidate,
            stepValue: Math.min(signal.gap, quote.netLiquidCreditGain) * 10,
          }))
      : [];
  }
  if (
    signal.kind === "parent_funding" &&
    signal.restrictedCreditPreparations?.length
  ) {
    const preparations = signal.restrictedCreditPreparations;
    const { restrictedCreditPreparations: _preparations, ...liquidSignal } =
      signal;
    return [
      ...context.actionCandidates.flatMap((candidate) => {
        const preparation = preparations.find(
          (preparation) => preparation.actionId === candidate.actionId,
        );
        return preparation
          ? [{ candidate, stepValue: preparation.capacityGain * 10 }]
          : [];
      }),
      ...economyCandidates(context, liquidSignal),
    ];
  }
  if (signal.kind === "parent_funding" && signal.restrictedCreditFunding) {
    return context.actionCandidates.flatMap((candidate) => {
      const quote = signal.restrictedCreditFunding!.find(
        (entry) => entry.request.payoutActionId === candidate.actionId,
      );
      const payout = candidate.economyProjection?.restrictedCreditPayout;
      if (
        !quote ||
        !payout ||
        quote.request.stateVersion !== context.input.playerView.stateVersion ||
        candidate.sourceCardInstanceId !== quote.payoutSourceCardInstanceId ||
        candidate.abilityId !== quote.payoutSourceAbilityId ||
        payout.amount !== quote.payoutCredits ||
        !corpEconomyCandidateHasExecutablePayload(context.input, candidate)
      )
        return [];
      return [
        {
          candidate,
          stepValue:
            Math.min(signal.gap, quote.consumer.newlyProvidedCreditsApplied) *
            10,
        },
      ];
    });
  }
  switch (signal.kind) {
    case "develop_campaign":
      return currentEconomyRoutes(
        context,
        signal.actionIds,
        (candidate) =>
          economyCampaignCandidateMatches(context, candidate, signal),
        (candidate) => economyDevelopmentStepValue(context, candidate, signal),
      );
    case "convert_immediate_operation":
      return currentEconomyRoutes(
        context,
        signal.actionIds,
        (candidate) =>
          immediateOperationCandidateMatchesSignal(candidate, signal),
        () =>
          economyImmediateOperationStepValue(
            signal,
            context.input.playerView.own.corpCreditGainDebt ?? 0,
          ),
      );
    case "convert_visible_card_payout":
      return currentEconomyRoutes(
        context,
        signal.actionIds,
        (candidate) =>
          visibleCardPayoutCandidateMatchesSignal(context, candidate, signal),
        () =>
          economyVisibleCardPayoutStepValue(
            signal,
            context.input.playerView.own.corpCreditGainDebt ?? 0,
          ),
      );
    case "prepare_immediate_operation": {
      const { own } = context.input.playerView;
      const options = new Map(
        signal.funding.map((option) => [option.actionId, option]),
      );
      return currentEconomyRoutes(
        context,
        signal.actionIds,
        (candidate) => {
          const option = options.get(candidate.actionId);
          if (
            !option ||
            signal.threshold.currentCredits !== corpGeneralCredits(own) ||
            option.creditsAfterFunding < signal.threshold.operationCreditCost ||
            (option.payout?.conversion.clickCost ?? 1) >= own.clicks ||
            option.creditsAfterFunding !==
              corpGeneralCredits(own) +
                exactCreditDelta(candidate, undefined, own.corpCreditGainDebt)
          )
            return false;
          return option.payout
            ? visibleCardPayoutCandidateMatchesSignal(
                context,
                candidate,
                option.payout,
              )
            : corpExactCurrentBasicLiquidCreditCandidate(
                context.input,
                candidate,
              );
        },
        (candidate) =>
          economyOperationThresholdStepValue(
            signal,
            options.get(candidate.actionId),
          ),
      );
    }
    case "develop_liquidity":
      return currentEconomyRoutes(
        context,
        signal.actionIds,
        exactBasicLiquidCreditCandidate,
        () => -9_999,
      );
    case "resolve_start_rez_choice":
      return currentEconomyRoutes(
        context,
        signal.actionIds,
        (candidate) => candidate.semanticActionType === "choice.resolve",
        () => 1,
      );
    case "resolve_optional_action_capacity_offer":
      return currentEconomyRoutes(
        context,
        signal.actionIds,
        (candidate) =>
          optionalActionCapacityCandidateMatchesSignal(candidate, signal),
        () => (signal.decision === "accept" ? 100 : 1),
      );
    case "parent_funding":
    case "reserve": {
      const route =
        signal.fundingRouteAssessment ??
        assessCorpEconomyFundingRoute(context, signal);
      return route.headActionId
        ? currentEconomyRoutes(
            context,
            fundingHeadActionIds(route),
            corpEconomyActionIsOwned,
            (candidate) =>
              immediateCorpLiquidCreditGain(
                candidate,
                context.input.playerView.own.corpCreditGainDebt,
              ) * 10,
          )
        : [];
    }
  }
}

export function fundingHeadActionIds(
  route: CorpEconomyFundingRouteAssessment,
): string[] {
  if (!route.headActionId) return [];
  // A deferred protection draw names the one payout that justified it.
  if (route.scoreProtectionDrawDeferral) return [route.headActionId];
  return [
    route.headActionId,
    ...(route.alternatives ?? []).map((a) => a.headActionId),
  ];
}

function currentEconomyRoutes(
  context: PlanSchedulerContext,
  actionIds: readonly string[],
  matches: (candidate: ActionSemanticCandidate) => boolean,
  stepValue: (candidate: ActionSemanticCandidate) => number,
): PlanMaterialization["candidates"] {
  const allowed = new Set(actionIds);
  return context.actionCandidates.flatMap((candidate) =>
    allowed.has(candidate.actionId) &&
    matches(candidate) &&
    corpEconomyCandidateHasExecutablePayload(context.input, candidate)
      ? [{ candidate, stepValue: stepValue(candidate) }]
      : [],
  );
}

function economyCampaignCandidateMatches(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
  signal: CorpEconomyDevelopmentSignal,
): boolean {
  if (signal.comparisonInstall) {
    const current = independentEconomyInstall(context, candidate.actionId);
    return (
      "signal" in current &&
      JSON.stringify(current.signal.comparisonInstall) ===
        JSON.stringify(signal.comparisonInstall)
    );
  }
  if (signal.investmentAllocation)
    return (
      JSON.stringify(
        currentCreditDiversionAllocation(
          context.input,
          candidate,
          signal.sourceInstanceId,
        ),
      ) === JSON.stringify(signal.investmentAllocation)
    );
  if (
    signal.cadence.kind === "immediate_on_rez" &&
    !certifiedImmediateRootRezCampaignCandidate(candidate, signal)
  )
    return false;
  if (signal.startRezChoiceBinding)
    return (
      candidate.actionId === signal.startRezChoiceBinding.actionId &&
      candidate.semanticActionType === "choice.resolve"
    );
  if (
    candidate.sourceCardInstanceId !== signal.sourceInstanceId ||
    candidate.sourceDefinitionId !== signal.sourceDefinitionId
  )
    return false;
  if (signal.cadence.kind === "renewable_counter_on_rez")
    return (
      currentCorpRenewableCounterRez(
        context.input,
        currentLegalActionsById(context.input).get(candidate.actionId),
      )?.deferredCredits === signal.payback.projectedCredits
    );
  if (signal.cadence.kind === "hosted_start_reserve" && signal.phase === "load")
    return reserveLoadFacts(context.input, candidate) !== undefined;
  if (signal.hostedCreditBankInvestment)
    return corpHostedBankLoadMatches(
      context.input,
      candidate,
      signal.hostedCreditBankInvestment,
    );
  if (signal.hostedCreditBankCycle)
    return currentCorpHostedBankCycleQuotes(context.input).some(
      (quote) =>
        quote.actionId === candidate.actionId &&
        JSON.stringify(quote) === JSON.stringify(signal.hostedCreditBankCycle),
    );
  return (
    candidate.semanticActionType ===
    (signal.phase === "install"
      ? "install.card"
      : signal.phase === "advance"
        ? "score.advance_card"
        : "corp_window.rez")
  );
}

function certifiedImmediateRootRezCampaignCandidate(
  candidate: ActionSemanticCandidate,
  signal: CorpEconomyDevelopmentSignal,
): boolean {
  const projection = candidate.economyProjection;
  return (
    signal.phase === "rez" &&
    signal.cadence.kind === "immediate_on_rez" &&
    projection?.kind === "immediate_liquid" &&
    projection.timing === "immediate" &&
    projection.creditRestriction === "general" &&
    projection.reliability === "guaranteed" &&
    projection.source === "legal_action_payload" &&
    projection.confidence === "high" &&
    Number.isSafeInteger(projection.grossLiquidCreditGain) &&
    projection.grossLiquidCreditGain === signal.payback.projectedCredits &&
    Number.isSafeInteger(projection.creditCost) &&
    projection.creditCost === signal.payback.setupCreditCost &&
    Number.isSafeInteger(projection.netLiquidCreditGain) &&
    projection.netLiquidCreditGain === signal.payback.projectedNetCredits &&
    projection.netLiquidCreditGain > 0 &&
    signal.payback.horizonTurns === 0
  );
}

export function assessCorpEconomyFundingRoute(
  context: PlanSchedulerContext,
  signal: CorpEconomyParentFundingSignal | CorpEconomyReserveSignal,
  campaigns: readonly CorpEconomyDevelopmentSignal[] = [],
  fundingContext?: CorpHostedBankFundingWindowContext,
): CorpEconomyFundingRouteAssessment {
  const sales = new Set<string>();
  const allowed = new Set(signal.actionIds);
  const candidates = context.actionCandidates.filter((candidate) => {
    if (
      !allowed.has(candidate.actionId) ||
      immediateCorpLiquidCreditGain(candidate) <= 0 ||
      candidate.economyProjection?.reliability !== "guaranteed"
    )
      return false;
    const assessment = corpEconomyExecutableAssessment(
      context.input,
      candidate,
    );
    if (!assessment) return false;
    if (assessment.status === "not_applicable") return true;
    // Two individually redundant layers must never be sold together in a
    // precomputed funding route. Execute one head, then requote the board.
    if (
      signal.kind !== "parent_funding" ||
      !signal.parentPlanInstanceId ||
      !signal.parentNeedId
    )
      return false;
    sales.add(candidate.actionId);
    return true;
  });
  const currentCredits =
    signal.kind === "reserve" && signal.mandatoryCreditObligation
      ? corpGeneralCredits(context.input.playerView.own)
      : context.input.playerView.own.credits;
  const demandForTarget = (
    targetCredits: number,
    evidence: readonly string[],
  ) =>
    createCreditDemand({
      demandId: signal.needId,
      side: "corp",
      ...(signal.kind === "parent_funding" && signal.parentPlanInstanceId
        ? { sourcePlanId: signal.parentPlanInstanceId }
        : {}),
      purpose: signal.urgentForScore
        ? "current_score_window"
        : "tactical_reserve",
      priority: signal.urgentForScore
        ? "current_foreground_plan"
        : "tactical_reserve",
      hardness: signal.kind === "parent_funding" ? "hard" : "soft",
      deadline: "end_of_current_turn",
      currentCredits,
      targetCredits,
      acceptedCreditRestrictions: ["general"],
      evidence,
    });
  const fullTargetCredits =
    signal.kind === "reserve"
      ? signal.targetCredits
      : (signal.scoreFundingMilestone?.targetCredits ??
        signal.incrementalDefenseReserve?.targetCredits ??
        currentCredits + signal.gap);
  const bankCycle =
    signal.kind === "parent_funding"
      ? corpHostedBankCycleForParentFunding(
          context.input,
          context.actionCandidates,
          signal,
          fundingContext,
        )
      : undefined;
  if (bankCycle)
    return {
      routeId: `${signal.needId}:hosted-bank-cycle:${bankCycle.sourceCardInstanceId}`,
      status:
        currentCredits + bankCycle.netLiquidCreditGain >= fullTargetCredits
          ? "covered_guaranteed"
          : "partial_guaranteed",
      reliability: "guaranteed",
      headActionId: bankCycle.actionId,
      hostedCreditBankCycle: bankCycle,
      fundingProgress: {
        targetCredits: fullTargetCredits,
        projectedCredits: currentCredits + bankCycle.netLiquidCreditGain,
      },
      evidence: [
        signal.evidenceCode,
        "corp_same_turn_hosted_bank_funding",
        currentCredits + bankCycle.netLiquidCreditGain < fullTargetCredits
          ? "corp_bank_cycle_incremental_funding_only"
          : "corp_bank_cycle_full_target_funded",
        `corp_bank_cycle_final_target:${fullTargetCredits}`,
        `corp_bank_cycle_projected_credits:${currentCredits + bankCycle.netLiquidCreditGain}`,
        `corp_bank_cycle_click_cost:${bankCycle.totalClickCost}`,
      ],
    };
  if (!Number.isFinite(currentCredits) || !Number.isFinite(fullTargetCredits)) {
    return {
      routeId: uncoveredFundingRouteId(signal.needId),
      status: "uncovered",
      reliability: "contingent",
      evidence: [signal.evidenceCode, "corp_funding_target_invalid"],
    };
  }
  const fullTargetDemand = demandForTarget(fullTargetCredits, [
    signal.evidenceCode,
  ]);
  const currentCorpCreditGainDebt =
    context.input.playerView.own.corpCreditGainDebt ?? 0;
  const search = (demand: typeof fullTargetDemand) =>
    searchFundingRoutes({
      currentCorpCreditGainDebt,
      demand,
      candidates,
      remainingClicks: context.input.playerView.own.clicks,
      mutuallyExclusiveActions: sales,
    });
  const fullTargetResult = search(fullTargetDemand);
  let result = fullTargetResult;
  const progressEvidence: string[] = [];
  const exactIncrementalDefenseReserve =
    signal.kind === "parent_funding" &&
    signal.immediateDefenseConversion === true &&
    signal.incrementalDefenseReserve !== undefined &&
    typeof signal.parentPlanInstanceId === "string" &&
    signal.parentPlanInstanceId.length > 0 &&
    typeof signal.parentNeedId === "string" &&
    signal.parentNeedId.length > 0 &&
    Number.isFinite(signal.gap) &&
    signal.gap > 0 &&
    Number.isFinite(signal.incrementalDefenseReserve.targetCredits) &&
    signal.incrementalDefenseReserve.targetCredits > currentCredits &&
    signal.incrementalDefenseReserve.targetCredits - currentCredits ===
      signal.gap &&
    signal.incrementalDefenseReserve.serverId.length > 0 &&
    signal.incrementalDefenseReserve.iceInstanceId.length > 0;
  const exactIncrementalScoreFunding =
    signal.kind === "parent_funding" &&
    signal.needId.startsWith("score-support:") &&
    signal.parentPlanModuleId === "corp.score_agenda" &&
    signal.delegatedPriorityClass !== undefined &&
    signal.urgentForScore === true &&
    signal.scoreFundingMilestone?.deadline === "multi_turn" &&
    signal.scoreFundingMilestone?.remainingGap === signal.gap &&
    signal.scoreFundingMilestone.observedCredits === currentCredits &&
    signal.scoreFundingMilestone.targetCredits ===
      currentCredits + signal.gap &&
    Number.isFinite(signal.gap) &&
    signal.gap > 0;
  if (
    signal.kind === "parent_funding" &&
    signal.scoreFundingMilestone &&
    signal.scoreFundingMilestone.deadline !== "multi_turn" &&
    fullTargetResult.bestRoute.status === "uncovered" &&
    !fullTargetResult.searchExhausted
  ) {
    progressEvidence.push(
      "corp_score_funding_hard_deadline_unreachable",
      `corp_score_funding_deadline:${signal.scoreFundingMilestone.deadline}`,
      `corp_score_funding_required_before_deadline:${fullTargetCredits}`,
    );
  }
  const exactIncrementalAmbushFunding =
    signal.kind === "parent_funding" &&
    (signal.needId.startsWith("ambush-funding:") ||
      signal.needId.startsWith("ambush-defense-funding:")) &&
    signal.parentPlanModuleId === "corp.ambush_and_bluff" &&
    signal.parentNeedId === signal.needId &&
    signal.delegatedPriorityClass === undefined &&
    (signal.parentPriorityClass === "P5" ||
      (signal.needId.startsWith("ambush-defense-funding:") &&
        signal.parentPriorityClass === "P4")) &&
    Number.isFinite(signal.gap) &&
    signal.gap > 0;
  const incrementalProgressAllowed =
    (signal.kind === "reserve" &&
      Number.isFinite(signal.targetCredits) &&
      currentCredits < signal.targetCredits) ||
    exactIncrementalDefenseReserve ||
    exactIncrementalScoreFunding ||
    exactIncrementalAmbushFunding;
  if (
    incrementalProgressAllowed &&
    !fullTargetResult.searchExhausted &&
    fullTargetResult.bestRoute.status === "uncovered"
  ) {
    // A partial milestone needs spendable credits. If the first gain can
    // only service debt, a sequence must prove at least one liquid credit.
    let maximumSingleActionGain = 0;
    for (const candidate of candidates) {
      const projection = candidate.economyProjection!;
      if (
        projection.clickCost > context.input.playerView.own.clicks ||
        projection.creditCost > currentCredits
      )
        continue;
      maximumSingleActionGain = Math.max(
        maximumSingleActionGain,
        immediateCorpLiquidCreditGain(candidate, currentCorpCreditGainDebt),
      );
    }
    const incrementalGap = Math.min(
      fullTargetCredits - currentCredits,
      Math.max(maximumSingleActionGain, currentCorpCreditGainDebt > 0 ? 1 : 0),
    );
    if (incrementalGap > 0) {
      const incrementalTarget = currentCredits + incrementalGap;
      const incrementalResult = search(
        demandForTarget(incrementalTarget, [
          signal.evidenceCode,
          "corp_reserve_incremental_progress_contract",
          `corp_reserve_final_target:${fullTargetCredits}`,
          `corp_reserve_incremental_target:${incrementalTarget}`,
        ]),
      );
      if (
        incrementalResult.bestRoute.status === "covered_guaranteed" &&
        incrementalResult.bestRoute.reliability === "guaranteed"
      ) {
        result = incrementalResult;
        const evidencePrefix =
          signal.kind === "reserve"
            ? "corp_reserve"
            : exactIncrementalScoreFunding
              ? "corp_incremental_score_funding"
              : exactIncrementalAmbushFunding
                ? "corp_incremental_ambush_funding"
                : "corp_incremental_defense_reserve";
        progressEvidence.push(
          `${evidencePrefix}_incremental_route:true`,
          `${evidencePrefix}_final_target:${fullTargetCredits}`,
          `${evidencePrefix}_incremental_target:${incrementalTarget}`,
        );
      }
    }
  }
  const route = result.bestRoute;
  const head =
    route.status === "covered_guaranteed" && route.reliability === "guaranteed"
      ? route.steps.find(
          (step) =>
            step.kind === "legal_action" &&
            step.ownTurnOffset === 0 &&
            typeof step.actionId === "string",
        )
      : undefined;
  const proposedPreparation =
    signal.kind === "parent_funding" && head?.actionId
      ? corpFreeRezPayoutPreparation(
          context.input,
          context.actionCandidates,
          signal,
          head.actionId,
          campaigns,
        )
      : undefined;
  const preparation =
    proposedPreparation &&
    (route.projectedCredits < fullTargetCredits ||
      currentCredits + proposedPreparation.projectedCurrentCredits >=
        fullTargetCredits)
      ? proposedPreparation
      : undefined;
  const currentTurnDefenseFunding =
    !preparation &&
    exactIncrementalDefenseReserve &&
    signal.kind === "parent_funding" &&
    signal.parentPriorityClass === "P2"
      ? currentTerminalDefenseBankFunding(
          context.input,
          head?.actionId,
          signal.gap,
        )
      : undefined;
  const alternatives =
    head && !preparation && !currentTurnDefenseFunding
      ? result.routes.flatMap((other) => {
          const first = other.steps[0];
          if (
            other === route ||
            other.status !== "covered_guaranteed" ||
            other.totalClickCost !== route.totalClickCost ||
            first?.kind !== "legal_action" ||
            first.ownTurnOffset !== 0 ||
            !first.actionId ||
            first.actionId === head.actionId
          )
            return [];
          return [
            {
              headActionId: first.actionId,
              routeId: other.routeId,
              projectedCredits: other.projectedCredits,
            },
          ];
        })
      : [];
  const projectedCredits = preparation
    ? currentCredits + preparation.projectedCurrentCredits
    : Math.max(
        route.projectedCredits,
        currentTurnDefenseFunding?.projectedCredits ?? 0,
      );
  return {
    routeId: preparation
      ? `${route.routeId}:free-rez-payout:${preparation.sourceInstanceId}`
      : route.routeId,
    status: head?.actionId
      ? projectedCredits >= fullTargetCredits
        ? "covered_guaranteed"
        : "partial_guaranteed"
      : route.status === "uncovered" &&
          (fullTargetResult.searchExhausted || result.searchExhausted)
        ? "search_incomplete"
        : route.status,
    fundingProgress: { targetCredits: fullTargetCredits, projectedCredits },
    ...(alternatives.length && { alternatives }),
    reliability: route.reliability,
    ...(preparation
      ? {
          headActionId: preparation.actionId,
          freeRezPayoutPreparation: preparation,
        }
      : head?.actionId
        ? { headActionId: head.actionId }
        : {}),
    ...(currentTurnDefenseFunding ? { currentTurnDefenseFunding } : {}),
    evidence: [
      ...result.evidence,
      ...route.evidence,
      ...progressEvidence,
      ...(preparation
        ? [
            "corp_free_rez_prepares_better_current_payout",
            `corp_free_rez_payout_credits:${preparation.payoutCredits}`,
            "corp_free_rez_preparation_is_not_immediate_liquid_income",
          ]
        : []),
    ],
  };
}

function currentTerminalDefenseBankFunding(
  input: AiDecisionInput,
  headActionId: string | undefined,
  gap: number,
): CorpEconomyFundingRouteAssessment["currentTurnDefenseFunding"] {
  const view = input.playerView;
  const debt = view.own.corpCreditGainDebt ?? 0;
  const head = headActionId
    ? currentLegalActionsById(input).get(headActionId)
    : undefined;
  if (
    head?.type !== "activated_card_ability" ||
    head.payload?.cardImplementationTakesHostedCredits !== true ||
    head.payload.hostedCreditTakeMode !== "up_to_amount_if_available" ||
    head.payload.cardId !== head.source
  ) {
    return undefined;
  }
  const bank = view.servers
    .flatMap((server) => server.root)
    .find((card) => card.instanceId === head.source);
  const poolCredits = bank?.counters?.bit;
  const profile = corpRezHostedCreditPayoutProfile(bank?.definitionId);
  if (
    !bank?.known ||
    !bank.rezzed ||
    !profile ||
    !Number.isSafeInteger(poolCredits) ||
    poolCredits === undefined ||
    poolCredits < gap + debt ||
    head.payload.hostedCreditTakeAmount !== profile.payoutCredits ||
    head.costs.length !== 1 ||
    head.costs[0]?.clicks !== 1 ||
    Object.entries(head.costs[0]).some(
      ([key, value]) => key !== "clicks" && value !== 0,
    )
  ) {
    return undefined;
  }
  const clickCost = Math.ceil((gap + debt) / profile.payoutCredits);
  if (clickCost !== view.own.clicks || clickCost <= 1) return undefined;
  return {
    stateVersion: view.stateVersion,
    clickCost,
    projectedCredits:
      view.own.credits +
      settleCorpCreditGainDebt(
        Math.min(poolCredits, clickCost * profile.payoutCredits),
        debt,
      ).poolGain,
  };
}

/** Guaranteed income which leaves this free score available. A credit
 * operation can consume a card, a payout can consume a pool. Keep their
 * identities separate and let the existing funding search price each route. */
export function incomeBeforeFreeScore(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  agenda: string,
  projectId: string,
  target: number,
): string[] {
  const own = input.playerView.own;
  const actions = currentLegalActionsById(input);
  const sources = candidates.filter((candidate) => {
    const p = candidate.economyProjection;
    const a = actions.get(candidate.actionId);
    if (
      !a ||
      !corpEconomyActionIsOwned(candidate) ||
      (a.type !== "gain_credit" &&
        a.type !== "play_operation" &&
        a.type !== "activated_card_ability") ||
      p?.reliability !== "guaranteed" ||
      p.cardsDrawn !== 0 ||
      p.clickCost > own.clicks ||
      p.creditCost > own.credits ||
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length ||
      candidate.hardGates.some((g) => g.status === "block") ||
      candidate.projectionIssues.length ||
      a.choiceRequirements?.length ||
      a.targetRequirements.length ||
      corpEconomyExecutableAssessment(input, candidate)?.status !==
        "not_applicable"
    )
      return false;
    const q = readCorpActionRiskProjection(input, a);
    if (!q.complete) return false;
    const balance =
      own.credits +
      immediateCorpLiquidCreditGain(candidate, own.corpCreditGainDebt);
    const outcome = q.freeScoreOutcomes?.find((x) => x.agendaCardId === agenda);
    return (
      outcome !== undefined &&
      q.projectedView.own.credits === balance &&
      q.projectedView.own.clicks === own.clicks - p.clickCost &&
      (balance < target || outcome.creditsAfter >= balance)
    );
  });
  if (!sources.length) return [];

  // Most windows close in one action. No second route search is needed.
  const direct = sources.filter(
    (c) =>
      own.credits + immediateCorpLiquidCreditGain(c, own.corpCreditGainDebt) >=
      target,
  );
  if (
    direct.length &&
    direct.every((c) => c.economyProjection!.clickCost <= 1) &&
    sources.every((c) => c.economyProjection!.clickCost > 0)
  )
    return direct.map((c) => c.actionId);

  const search = searchFundingRoutes({
    demand: createCreditDemand({
      demandId: "score-support:" + projectId,
      side: "corp",
      purpose: "current_score_window",
      priority: "current_foreground_plan",
      hardness: "hard",
      deadline: "end_of_current_turn",
      currentCredits: own.credits,
      targetCredits: target,
    }),
    candidates: sources,
    currentCorpCreditGainDebt: own.corpCreditGainDebt ?? 0,
    remainingClicks: own.clicks,
  });
  // Supply every step of the covered paths. Economy rebinds the actual head
  // to the current parent and need. No future action is committed here.
  const ids = new Set<string>();
  for (const route of search.routes) {
    if (route.status !== "covered_guaranteed") continue;
    for (const step of route.steps) if (step.actionId) ids.add(step.actionId);
  }
  return [...ids];
}

// Only the basic action can be repeated here without changing a card, its
// counters or the available offers. Other sources prove their first payout only.
export function guaranteedCorpIncomeWithinClicks(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  availableClicks: number,
): number {
  const projection = candidate.economyProjection;
  const gain = immediateCorpLiquidCreditGain(candidate);
  if (gain <= 0 || projection?.reliability !== "guaranteed") return 0;
  const action = currentLegalActionsById(input).get(candidate.actionId);
  if (!action) return 0;
  const clicks = currentLegalActionResourceCost(action, "clicks");
  if (clicks <= 0 || clicks > availableClicks) return 0;
  const debt = input.playerView.own.corpCreditGainDebt ?? 0;
  if (
    projection.repeatable === true &&
    corpExactCurrentBasicLiquidCreditCandidate(input, candidate)
  ) {
    const uses = projection.maxCurrentTurnUses;
    return basicCorpPoolGain(
      { clicks, gain },
      uses === undefined ? availableClicks : Math.min(availableClicks, uses * clicks),
      debt,
    );
  }
  return debt > 0 ? immediateCorpLiquidCreditGain(candidate, debt) : gain;
}

export function immediateCorpLiquidCreditGain(
  candidate: ActionSemanticCandidate,
  debt = 0,
): number {
  const projection = candidate.economyProjection;
  if (
    !projection ||
    projection.kind !== "immediate_liquid" ||
    projection.timing !== "immediate" ||
    projection.creditRestriction !== "general"
  ) {
    return 0;
  }
  const projectedGain = projection.netLiquidCreditGain;
  if (
    typeof projectedGain !== "number" ||
    !Number.isFinite(projectedGain) ||
    projectedGain <= 0
  )
    return 0;
  if (!debt || projection.corpStandardCreditGain === undefined)
    return projectedGain;
  return (
    projectedGain -
    settleCorpCreditGainDebt(projection.corpStandardCreditGain, debt)
      .intercepted
  );
}

export function corpEconomyCandidateHasExecutablePayload(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  return corpEconomyExecutableAssessment(input, candidate) !== undefined;
}

function corpEconomyExecutableAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
) {
  const action = currentLegalActionsById(input).get(candidate.actionId);
  if (
    input.side !== "corp" ||
    !action ||
    (Number(action.payload?.drawCardsAmount ?? 0) > 0 &&
      input.playerView.own.stackOrRdCount <= 0)
  )
    return undefined;
  const liquidation = assessCorpIceLiquidation(input, action);
  return liquidation.status === "not_applicable" ||
    liquidation.status === "preserved"
    ? liquidation
    : undefined;
}

function economyDevelopmentStepValue(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
  signal: CorpEconomyDevelopmentSignal,
): number {
  if (signal.comparisonInstall) return 0;
  if (signal.investmentAllocation)
    return signal.investmentAllocation.incrementalConditionalCredits * 10;
  if (signal.deferredInvestment)
    return signal.deferredInvestment.conditionalNetCredits * 10;
  if (signal.deferredStart)
    return Math.max(1, signal.deferredStart.conditionalNetCredits * 10);
  if (
    signal.cadence.kind === "hosted_start_reserve" ||
    signal.cadence.kind === "counter_cashout_development" ||
    signal.cadence.kind === "hosted_credit_bank_cycle" ||
    signal.cadence.kind === "hosted_credit_bank_investment"
  )
    return Math.max(1, signal.payback.projectedNetCredits * 10);
  if (signal.phase === "rez")
    return Math.max(1, signal.payback.projectedNetCredits * 10);

  const targetServerId = candidateTargetIds(candidate).find(
    (targetId) => targetId === "new_remote" || isRemoteServerId(targetId),
  );
  if (!targetServerId) return 10;
  if (targetServerId === "new_remote") {
    const installedScoreProjectExists = domain(context).scoreProjects.some(
      (project) => project.phase !== "install_agenda",
    );
    return installedScoreProjectExists ? 5 : 25;
  }
  const server = context.input.playerView.servers.find(
    (candidateServer) => candidateServer.id === targetServerId,
  );
  if (!server) return 10;
  if (
    server.root.length > 0 &&
    !(
      signal.riskAdjustment?.fundedLightProtection &&
      server.root.every((card) => card.known && card.type === "upgrade")
    )
  )
    return 10;
  return 60 + Math.min(3, server.ice.length) * 10;
}

export function economyMaterialization(
  instance: PlanInstance,
  signal: CorpEconomyNeedSignal,
  candidates: PlanMaterialization["candidates"],
): PlanMaterialization {
  return {
    step: {
      stepId: `${instance.instanceId}:fund`,
      capability: {
        capabilityId: "develop_or_convert_corp_economy",
        semanticActionTypes: [
          ...new Set(
            candidates.map((entry) => entry.candidate.semanticActionType),
          ),
        ],
      },
      purpose:
        signal.kind === "restore_income"
          ? "Restore the current Engine-quoted installed income function; future activations require fresh offers."
          : signal.kind === "parent_funding" &&
              signal.fundingRouteAssessment?.freeRezPayoutPreparation
            ? "Prepare the admitted free finite-pool source for the exact funding parent; revalidate rez and liquid payout after each Engine transition."
            : signal.kind === "develop_campaign"
              ? `Advance the admitted ${signal.sourceDefinitionId} economy campaign from ${signal.phase} to ${signal.completion.expectedState}.`
              : signal.kind === "convert_immediate_operation"
                ? `Convert the Engine-certified immediate ${signal.sourceDefinitionId} operation once, consuming its exact HQ source.`
                : signal.kind === "convert_visible_card_payout"
                  ? `Take the exact currently quoted visible-card payout from ${signal.sourceDefinitionId}, then revalidate the source.`
                  : signal.kind === "prepare_immediate_operation"
                    ? `Fund the reviewed ${signal.sourceDefinitionId} operation with the bound income action, then revalidate its new LegalAction.`
                    : signal.kind === "develop_liquidity"
                      ? signal.residualCapacityOnly
                        ? `Use one otherwise unbound normal click for explicitly nonstrategic residual capacity in ${signal.turnKey}; claim no campaign or parent progress.`
                        : `Convert the exact Engine-certified Basic Credit action toward the stable, visible-demand target of ${signal.targetCredits} credits.`
                      : signal.kind === "resolve_start_rez_choice"
                        ? "Decline the exact current Corp start-of-turn rez choice because no reviewed economy campaign is admitted."
                        : signal.kind ===
                            "resolve_optional_action_capacity_offer"
                          ? signal.decision === "accept"
                            ? `Accept the exact current optional action-capacity offer from ${signal.sourceDefinitionId}; the granted action is replanned by its normal domain owner.`
                            : `Decline the exact current optional action-capacity offer from ${signal.sourceDefinitionId} because its restricted follow-up has no admitted productive route.`
                          : signal.kind === "parent_funding" &&
                              signal.restrictedCreditPreparations?.length
                            ? "Prepare conditional stored install/rez capacity or liquid funding for the bound installed-ICE reserve; revalidate the remaining gap after this current head."
                            : signal.kind === "parent_funding" &&
                                signal.restrictedCreditFunding
                              ? "Take the exact restricted payout for the bound current install/rez consumer, then return control to its resident parent."
                              : signal.kind === "parent_funding" &&
                                  signal.fundingRouteAssessment
                                    ?.hostedCreditBankCycle
                                ? "Execute the current Engine-quoted hosted-bank head for the bound Corp funding need; revalidate the source and remaining rest-turn cycle after this transition."
                                : "Convert an immediate positive liquid-credit route for the bound Corp funding need.",
    },
    candidates,
  };
}

function optionalActionCapacityCandidateMatchesSignal(
  candidate: ActionSemanticCandidate,
  signal: CorpEconomyOptionalActionCapacitySignal,
): boolean {
  const projection = candidate.actionCapacityProjection;
  if (signal.decision === "decline") {
    return (
      candidate.actionId === signal.actionIds[0] &&
      candidate.sourceKind === "card" &&
      candidate.actionType === "trigger_ability" &&
      candidate.sourceCardInstanceId === signal.sourceInstanceId &&
      candidate.sourceDefinitionId === signal.sourceDefinitionId &&
      projection?.followupActionCapacity === 0
    );
  }
  return (
    candidate.sourceKind === "card" &&
    candidate.actionType === "trigger_ability" &&
    candidate.semanticActionType === "score_conversion.gain_action_capacity" &&
    candidate.sourceCardInstanceId === signal.sourceInstanceId &&
    candidate.sourceDefinitionId === signal.sourceDefinitionId &&
    projection?.timing === "immediate" &&
    projection.reliability === "guaranteed" &&
    projection.followupActionCapacity === signal.followupActionCapacity &&
    projection.restriction === signal.restriction &&
    projection.allowedActionTypes.length === signal.allowedActionTypes.length &&
    signal.allowedActionTypes.every((actionType) =>
      projection.allowedActionTypes.includes(actionType),
    )
  );
}

function immediateOperationCandidateMatchesSignal(
  candidate: ActionSemanticCandidate,
  signal: CorpEconomyImmediateOperationSignal,
): boolean {
  const projection = candidate.economyProjection;
  return (
    candidate.sourceKind === "card" &&
    candidate.sourceCardInstanceId === signal.sourceInstanceId &&
    candidate.sourceDefinitionId === signal.sourceDefinitionId &&
    candidate.semanticActionType === "economy.gain_credit" &&
    candidate.actionType === "play_operation" &&
    candidate.costProfile.costKnownStatus === "known" &&
    candidate.costProfile.additionalCosts.length === 0 &&
    projection?.kind === "immediate_liquid" &&
    projection.timing === "immediate" &&
    projection.creditRestriction === "general" &&
    projection.clickCost === signal.conversion.clickCost &&
    projection.creditCost === signal.conversion.creditCost &&
    projection.grossLiquidCreditGain ===
      signal.conversion.grossLiquidCreditGain &&
    projection.netLiquidCreditGain === signal.conversion.netLiquidCreditGain &&
    projection.cardsDrawn === signal.conversion.cardsDrawn &&
    projection.cardsConsumed === signal.conversion.cardsConsumed &&
    projection.netHandDelta === signal.conversion.netHandDelta &&
    projection.payoutMode === signal.conversion.payoutMode &&
    projection.reliability === signal.conversion.reliability &&
    projection.source === signal.conversion.source &&
    projection.confidence === "high"
  );
}

function visibleCardPayoutCandidateMatchesSignal(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
  signal: CorpEconomyVisibleCardWithdrawalSignal,
): boolean {
  const projection = candidate.economyProjection;
  const renewable =
    signal.conversion.payoutSource === "renewable_source_counter"
      ? currentCorpRenewableCounterPayout(
          context.input,
          currentLegalActionsById(context.input).get(candidate.actionId),
        )
      : undefined;
  return (
    candidate.sourceKind === "card" &&
    candidate.sourceCardInstanceId === signal.sourceInstanceId &&
    (candidate.sourceDefinitionId === undefined ||
      candidate.sourceDefinitionId === signal.sourceDefinitionId) &&
    candidate.semanticActionType === "economy.gain_credit" &&
    candidate.actionType === "activated_card_ability" &&
    candidate.costProfile.costKnownStatus === "known" &&
    (signal.conversion.payoutSource === "renewable_source_counter"
      ? renewable?.expectedGrossCreditGain ===
        signal.conversion.grossLiquidCreditGain
      : candidate.costProfile.additionalCosts.length === 0) &&
    projection?.kind === "immediate_liquid" &&
    projection.timing === "immediate" &&
    projection.creditRestriction === "general" &&
    projection.clickCost === signal.conversion.clickCost &&
    projection.creditCost === signal.conversion.creditCost &&
    projection.grossLiquidCreditGain ===
      signal.conversion.grossLiquidCreditGain &&
    projection.netLiquidCreditGain === signal.conversion.netLiquidCreditGain &&
    projection.cardsDrawn === 0 &&
    projection.cardsConsumed === 0 &&
    projection.netHandDelta === 0 &&
    projection.payoutMode === signal.conversion.payoutMode &&
    projection.reliability === "guaranteed" &&
    projection.source === "legal_action_payload" &&
    projection.confidence === "high"
  );
}
