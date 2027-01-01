import { ambushFundingNeedId } from "../ambush/ambush-install-facts";
import { actionMatchesCurrentDecision, currentLegalActionsById } from "../../actions/current-legal-action";
import { punishCampaignPriority } from "../punish/punish-priority";
import { corpGeneralCredits, currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import { corpAgendaSafekeepingCreditReserve } from "../defense/agenda-safekeeping-reserve";
import { visibleCorpOperationSource, visibleCorpOperationSources } from "../../runtime/corp-operation-origin";
import {
  currentCorpRenewableCounterPayout,
  currentCorpRenewableCounterRez,
} from "./renewable-source-counter-payout";
import { corpCentralRezShortfall } from "../defense/corp-defense-domain-signals";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import {
  economyCampaignTarget,
  readEconomyInstallationPrice,
} from "./economy-installation-facts";
import { preferConcealedAccessEffect } from "./concealed-access-effect";
import type { CampaignCheck, IncomeRefusal } from "./campaign-review";
import {
  deferredStartCampaign,
  campaignTrashEffort,
  ordinaryCampaignProtection,
} from "./deferred-start-campaign";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import { readCampaignIncome } from "./campaign-income-facts";
import { corpUnsuccessfulRunIncomeProfile } from "./unsuccessful-run-income";
import { isRemoteServerId, isChoiceSourceOf } from "@netgrid/shared";
import { exactCreditDelta } from "../../plans/turn-projection";
import { assessCorpSpendAgainstScoreFundingMilestones } from "../score/corp-score-funding";
import {
  campaignIceProtection,
  corpFundedCentralProtectionReserve,
} from "../defense/corp-server-protection-reserve";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { rootRezCreditOutcomeProjectionStatus } from "../../actions/action-economy-projection";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { type CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";

import { type CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import {
  corpExactCurrentBasicLiquidCreditCandidate,
  corpVisibleLiquidityDemandTarget,
} from "./economy-domain-signals";
import {
  corpScoreClosesBeforeMandatoryDraw,
  type CorpScoreProjectSignal,
} from "../../plans/corp-score-contracts";
import { corpScorePriorityClass } from "../score/corp-score-priority";
import { scoreFundingPreservesCounterBanks } from "../score/score-counter-bank-funding";
import { type CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { uniqueBy } from "../../runtime/collection";
import {
  corpHostedCreditBankProfile,
  corpImmediateEconomyGainFromHint,
  corpRezHostedCreditPayoutProfile,
} from "../../runtime/corp-canonical-credit-facts";
import { corpDefenseReserveNeeds } from "../defense/corp-defense-funding-facts";
import { corpCandidatePreservesVoluntaryDrawHorizon } from "../../runtime/corp-draw-action-facts";
import { corpVoluntaryDrawLeavesUnsafeMandatoryHorizon } from "../../runtime/corp-draw-admission";
import { assessCorpEconomyAssetPayback } from "./economy-asset-payback";
import { remotePathMeetsProtectionTarget } from "../../runtime/corp-remote-maturity-assessment";
import {
  corpReservedScoreServerIds,
  corpScoreProjectReservesSlotAfterCampaign,
  scoreInstallWaitsBeyondCampaignPayouts,
} from "../../runtime/corp-scoreline/score-hand-support";
import { visibleKnownCardType } from "../../runtime/visible-action-facts";
import { type CorpPunishCampaignSignal } from "../punish/punish-types";
import { corpEconomyPriorityClass } from "./economy-evaluation";
import {
  corpRepeatableActionIncomeProfile,
  corpSourceTrashActionIncomeProfile,
  corpScoredActionIncomeProfile,
} from "./repeatable-income-profile";

import {
  type CorpEconomyImmediateOperationSignal,
  type CorpEconomyOperationThresholdSignal,
  type CorpEconomyOptionalActionCapacitySignal,
  type CorpEconomyVisibleCardWithdrawalSignal,
} from "./economy-types";

export function corpOpenEconomyPlanOwnsAction(
  domain: CorpPlanDomain,
  actionId: string,
): boolean {
  return domain.economyNeeds.some(
    (signal) =>
      signal.actionIds.includes(actionId) &&
      ((signal.kind === "restore_income" &&
        signal.status === "restore_income") ||
        signal.kind === "develop_campaign" ||
        signal.kind === "convert_immediate_operation" ||
        signal.kind === "convert_visible_card_payout" ||
        signal.kind === "prepare_immediate_operation" ||
        signal.kind === "develop_liquidity" ||
        signal.kind === "resolve_reserve_withdrawal" ||
        signal.kind === "resolve_automatic_run_income" ||
        signal.kind === "resolve_start_rez_choice" ||
        signal.kind === "resolve_optional_action_capacity_offer" ||
        ("gap" in signal && signal.gap > 0)),
  );
}

export function corpCandidateIsImmediateRootRezEconomySource(
  candidate: ActionSemanticCandidate,
): boolean {
  if (
    candidate.semanticActionType !== "corp_window.rez" ||
    !candidate.sourceDefinitionId
  ) {
    return false;
  }
  const hint = AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId);
  return (
    (hint?.cardType === "asset" || hint?.cardType === "upgrade") &&
    hint?.effects?.some(
      (effect) =>
        effect.kind === "economy" &&
        effect.scope === "corp" &&
        effect.timing === "on_rez",
    ) === true
  );
}

export function corpOptionalActionCapacityConversions(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpEconomyOptionalActionCapacitySignal[] {
  return candidates.flatMap<CorpEconomyOptionalActionCapacitySignal>(
    (candidate) => {
      const projection = candidate.actionCapacityProjection;
      const accept = input.legalActions.find(
        (action) => action.actionId === candidate.actionId,
      );
      if (
        candidate.actorSide !== "corp" ||
        candidate.sourceKind !== "card" ||
        candidate.actionType !== "trigger_ability" ||
        candidate.semanticActionType !==
          "score_conversion.gain_action_capacity" ||
        typeof candidate.sourceCardInstanceId !== "string" ||
        typeof candidate.sourceDefinitionId !== "number" ||
        projection?.timing !== "immediate" ||
        projection.reliability !== "guaranteed" ||
        projection.followupActionCapacity <= 0 ||
        projection.preExistingActionCost !== 0 ||
        (projection.restriction !== "unrestricted" &&
          projection.restriction !== "install_only" &&
          projection.restriction !== "program_install_only" &&
          projection.restriction !== "run_only") ||
        !accept
      ) {
        return [];
      }
      const capacity = {
        kind: "resolve_optional_action_capacity_offer" as const,
        needId: `optional-action-capacity:${candidate.sourceCardInstanceId}:${input.playerView.stateVersion}`,
        sourceInstanceId: candidate.sourceCardInstanceId,
        sourceDefinitionId: candidate.sourceDefinitionId,
        restriction: projection.restriction,
        allowedActionTypes: [...projection.allowedActionTypes],
        followupActionCapacity: projection.followupActionCapacity,
        observedAtStateVersion: input.playerView.stateVersion,
        completion: { kind: "offer_consumed" as const },
        urgentForScore: false,
      };
      if (
        accept.payload?.actionEconomyAbility !== "accept_extra_action_offer"
      ) {
        // A current activation can be left unused without an Engine decline.
        // Its unrestricted gain can fund a normal action in the same turn.
        return projection.restriction === "unrestricted" &&
          accept.costs.length === 0 &&
          (projection.sourceCounterCost ?? 0) > 0
          ? [
              {
                ...capacity,
                actionIds: [candidate.actionId],
                decision: "accept",
                evidenceCode:
                  "corp_current_counter_conversion_grants_an_action",
              },
            ]
          : [];
      }
      const decline = input.legalActions.find(
        (action) =>
          action.type === "trigger_ability" &&
          action.side === "corp" &&
          action.source === accept.source &&
          action.timingPoint === accept.timingPoint &&
          action.expiresAtStateVersion === accept.expiresAtStateVersion &&
          action.payload?.restrictedActionFamily ===
            accept.payload?.restrictedActionFamily &&
          action.payload?.actionEconomyAbility === "decline_extra_action_offer",
      );
      const declineCandidate = candidates.find(
        (entry) =>
          entry.actionId === decline?.actionId &&
          entry.actorSide === "corp" &&
          entry.sourceCardInstanceId === candidate.sourceCardInstanceId &&
          entry.sourceDefinitionId === candidate.sourceDefinitionId &&
          entry.actionType === "trigger_ability" &&
          entry.actionCapacityProjection?.followupActionCapacity === 0,
      );
      if (!declineCandidate) return [];
      const drawCapacityProductive =
        projection.allowedActionTypes.includes("draw_card") &&
        input.playerView.own.gripOrHq.length <
          input.playerView.own.maxHandSize &&
        !corpVoluntaryDrawLeavesUnsafeMandatoryHorizon({
          remainingDeckCardsBeforeDraw: input.playerView.own.stackOrRdCount,
          mandatoryBaseDrawCount:
            input.playerView.corpMandatoryBaseDrawQuote?.baseCount,
          netDeckConsumption: 1,
          terminalNeedBeforeMandatoryDraw: false,
        });
      const acceptOffer =
        projection.allowedActionTypes.includes("gain_credit") ||
        drawCapacityProductive;
      const selectedActionId = acceptOffer
        ? candidate.actionId
        : declineCandidate.actionId;
      const rejectedActionId = acceptOffer
        ? declineCandidate.actionId
        : candidate.actionId;
      return [
        {
          ...capacity,
          actionIds: [selectedActionId],
          decision: acceptOffer ? "accept" : "decline",
          rejectedActionId,
          evidenceCode: "corp_optional_action_capacity_offer_accepted",
        },
      ];
    },
  );
}

export function corpReservedCampaignNextTurnClicks(
  scoreProjects: readonly CorpScoreProjectSignal[],
): number {
  return Math.max(
    0,
    ...scoreProjects.flatMap((project) =>
      project.conversion?.residentParent && project.continuationReserve
        ? [project.continuationReserve.remainingAdvancementCounters]
        : [],
    ),
  );
}

export function corpEconomyDevelopmentCampaigns(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  remoteProjects: CorpCorePlanDomain["remoteProjects"] = [],
  centralDefenseAllocation?: CorpCorePlanDomain["centralDefenseAllocation"],
  campaignChecks?: CampaignCheck[],
  compareReserves = false,
): CorpCorePlanDomain["economyNeeds"] {
  const signals: CorpCorePlanDomain["economyNeeds"] = [];
  const observed = campaignChecks && new Map<(typeof signals)[number], CampaignCheck>();
  const actionsById = currentLegalActionsById(input);
  const candidatesById = new Map(
    candidates.map((candidate) => [candidate.actionId, candidate]),
  );
  const candidatesBySource = new Map<string, ActionSemanticCandidate[]>();
  for (const candidate of candidates) {
    const source = candidate.sourceCardInstanceId;
    if (!source) continue;
    const entries = candidatesBySource.get(source) ?? [];
    entries.push(candidate);
    candidatesBySource.set(source, entries);
  }
  let centralReserve: number | undefined;
  const reservedScoreServerIds = corpReservedScoreServerIds(
    input,
    scoreProjects.filter((project) =>
      corpScoreProjectReservesSlotAfterCampaign(input, project),
    ),
  );
  const reservedNextTurnClicks =
    corpReservedCampaignNextTurnClicks(scoreProjects);
  const addCampaign = (
    card: VisibleCard,
    phase: "install" | "rez",
    currentServerId?: string,
  ): void => {
    if (!card.known || !card.definitionId) return;
    const runIncome = corpUnsuccessfulRunIncomeProfile(card.definitionId);
    if (
      currentServerId !== undefined &&
      !isRemoteServerId(currentServerId) &&
      !runIncome
    )
      return;
    if (visibleKnownCardType(input, card) !== "asset" && !runIncome) return;
    const definition = planningCardFactsByDefinitionId(card.definitionId);
    const sourceCandidates = candidatesBySource.get(card.instanceId) ?? [];
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    const startRezChoice = input.playerView.pendingChoice;
    const startRezOption =
      phase === "rez" &&
      startRezChoice?.side === "corp" &&
      startRezChoice.kind === "select_option" &&
      isChoiceSourceOf(startRezChoice.source, "corp_start.rez") &&
      startRezChoice.stateVersion === input.playerView.stateVersion
        ? startRezChoice.options.find(
            (option) =>
              option.selectable !== false &&
              option.id === `rez_${card.instanceId}` &&
              option.value === card.instanceId &&
              option.card?.instanceId === card.instanceId &&
              option.card.definitionId === card.definitionId &&
              Number.isSafeInteger(option.metadata?.creditCost) &&
              (option.metadata?.creditCost ?? -1) >= 0,
          )
        : undefined;
    const startRezAction = startRezOption
      ? input.legalActions.find(
          (action) =>
            action.type === "resolve_choice" &&
            action.side === "corp" &&
            action.source === "game_rule" &&
            action.expiresAtStateVersion === input.playerView.stateVersion &&
            action.choiceRequirements?.length === 1 &&
            action.choiceRequirements[0]?.choiceId ===
              startRezChoice?.choiceId &&
            action.choiceRequirements[0]?.minSelections === 1 &&
            action.choiceRequirements[0]?.maxSelections === 1 &&
            action.choiceRequirements[0]?.optionIds.includes(startRezOption.id),
        )
      : undefined;
    const startRezChoiceBinding =
      startRezChoice && startRezOption && startRezAction
        ? {
            actionId: startRezAction.actionId,
            choiceId: startRezChoice.choiceId,
            selectedOptionId: startRezOption.id,
            observedAtStateVersion: input.playerView.stateVersion,
          }
        : undefined;
    if (
      phase === "rez" &&
      definition?.side === "corp" &&
      definition.type === "asset"
    ) {
      const candidate = sourceCandidates.find(
        (entry) =>
          entry.sourceCardInstanceId === card.instanceId &&
          entry.sourceDefinitionId === card.definitionId &&
          entry.semanticActionType === "corp_window.rez",
      );
      const action = candidate
        ? actionsById.get(candidate.actionId)
        : undefined;
      const renewable = currentCorpRenewableCounterRez(input, action);
      if (candidate && renewable) {
        signals.push({
          kind: "develop_campaign",
          needId: `economy-renewable-counter-rez:${card.instanceId}`,
          sourceInstanceId: card.instanceId,
          sourceDefinitionId: card.definitionId,
          phase,
          actionIds: [candidate.actionId],
          cadence: {
            kind: "renewable_counter_on_rez",
            maximumSetupExecutions: 1,
          },
          payback: {
            projectedCredits: renewable.deferredCredits,
            setupCreditCost: 0,
            projectedNetCredits: renewable.deferredCredits,
            horizonTurns: 0,
          },
          completion: {
            kind: "source_phase_reached",
            expectedState: "installed_rezzed",
          },
          urgentForScore: false,
          evidenceCode: "corp_visible_free_rez_prepares_renewable_marker_only",
        });
        return;
      }
      const outcome =
        candidate && action
          ? rootRezCreditOutcomeProjectionStatus(candidate, action)
          : undefined;
      if (
        candidate &&
        outcome?.status === "guaranteed_positive" &&
        settleCorpCreditGainDebt(
          outcome.grossCreditGain,
          input.playerView.own.corpCreditGainDebt ?? 0,
        ).poolGain > outcome.rezCredits
      ) {
        signals.push({
          kind: "develop_campaign",
          needId: `economy-campaign:${card.instanceId}`,
          sourceInstanceId: card.instanceId,
          sourceDefinitionId: card.definitionId,
          phase,
          actionIds: [candidate.actionId],
          cadence: {
            kind: "immediate_on_rez",
            maximumSetupExecutions: 1,
          },
          payback: {
            projectedCredits: outcome.grossCreditGain,
            setupCreditCost: outcome.rezCredits,
            projectedNetCredits: outcome.netCreditGain,
            horizonTurns: 0,
          },
          completion: {
            kind: "source_phase_reached",
            expectedState: "installed_rezzed",
          },
          urgentForScore: false,
          evidenceCode:
            "corp_engine_certified_immediate_root_rez_credit_conversion",
        });
        return;
      }
    }
    // Conditional one-use conversion: this rez is preparation, never current
    // income. Its later activation must obtain a fresh native payout offer.
    const fixedCashout = corpSourceTrashActionIncomeProfile(card.definitionId);
    if (
      phase === "rez" &&
      fixedCashout &&
      input.playerView.timingPoint === "corp_action.main" &&
      input.playerView.own.clicks >= fixedCashout.actions &&
      card.maintenance !== true &&
      hint?.planRoles.includes("remote_asset_economy") &&
      hint.quality?.strategyCovered === true
    ) {
      const rez = sourceCandidates.find(
        (candidate) =>
          candidate.semanticActionType === "corp_window.rez" &&
          candidate.costProfile.costKnownStatus === "known" &&
          candidate.costProfile.additionalCosts.length === 0 &&
          Number.isSafeInteger(candidate.costProfile.creditCost) &&
          candidate.costProfile.creditCost! >= 0 &&
          candidate.costProfile.clickCost === 0,
      );
      if (rez) {
        const cost = rez.costProfile.creditCost!;
        const net =
          settleCorpCreditGainDebt(
            fixedCashout.credits,
            input.playerView.own.corpCreditGainDebt ?? 0,
          ).poolGain -
          cost -
          fixedCashout.actions;
        if (input.playerView.own.credits >= cost && net > 0) {
          const conceal = preferConcealedAccessEffect(
            input,
            card,
            scoreProjects,
          );
          signals.push({
            kind: "develop_campaign",
            ...(conceal ? { deferVoluntaryCashout: true as const } : {}),
            needId: `economy-fixed-cashout:${card.instanceId}:rez`,
            sourceInstanceId: card.instanceId,
            sourceDefinitionId: card.definitionId,
            phase: "rez",
            actionIds: [rez.actionId],
            cadence: {
              kind: "fixed_source_cashout",
              maximumSetupExecutions: 1,
            },
            payback: {
              projectedCredits: fixedCashout.credits,
              setupCreditCost: cost,
              projectedNetCredits: net,
              projectedOpportunityCostCredits: fixedCashout.actions,
              horizonTurns: 0,
            },
            completion: {
              kind: "source_phase_reached",
              expectedState: "installed_rezzed",
            },
            urgentForScore: false,
            evidenceCode: conceal
              ? "deck_tactic:access_traps"
              : "corp_conditional_one_use_source_cashout_after_rez",
          });
          return;
        }
      }
    }
    const counterCashout = corpCounterCashoutProfile(card.definitionId);
    if (phase === "rez" && counterCashout) {
      const currentAdvancementCounters = card.advancementCounters ?? 0;
      const rezCandidate = sourceCandidates.find(
        (candidate) =>
          candidate.sourceCardInstanceId === card.instanceId &&
          (candidate.sourceDefinitionId === undefined ||
            candidate.sourceDefinitionId === card.definitionId) &&
          candidate.semanticActionType === "corp_window.rez" &&
          candidate.costProfile.costKnownStatus === "known" &&
          Number.isSafeInteger(candidate.costProfile.creditCost) &&
          (candidate.costProfile.creditCost as number) >= 0 &&
          typeof candidate.costProfile.clickCost === "number" &&
          Number.isSafeInteger(candidate.costProfile.clickCost) &&
          candidate.costProfile.additionalCosts.length === 0,
      );
      const rezCreditCost = rezCandidate?.costProfile.creditCost;
      if (currentAdvancementCounters === 0) {
        const advanceCandidate = sourceCandidates.find(
          (candidate) =>
            candidate.sourceCardInstanceId === card.instanceId &&
            candidate.sourceDefinitionId === card.definitionId &&
            candidate.semanticActionType === "score.advance_card" &&
            candidate.costProfile.costKnownStatus === "known" &&
            Number.isSafeInteger(candidate.costProfile.creditCost) &&
            (candidate.costProfile.creditCost as number) >= 0 &&
            typeof candidate.costProfile.clickCost === "number" &&
            Number.isSafeInteger(candidate.costProfile.clickCost) &&
            candidate.costProfile.clickCost > 0 &&
            candidate.costProfile.additionalCosts.length === 0,
        );
        const advanceCreditCost = advanceCandidate?.costProfile.creditCost;
        const advanceClickCost = advanceCandidate?.costProfile.clickCost;
        const setupCreditCost =
          typeof advanceCreditCost === "number" &&
          typeof rezCreditCost === "number"
            ? advanceCreditCost + rezCreditCost
            : undefined;
        const projectedNetCredits =
          setupCreditCost === undefined
            ? undefined
            : counterCashout.creditsPerCounter - setupCreditCost;
        if (
          advanceCandidate &&
          typeof advanceClickCost === "number" &&
          setupCreditCost !== undefined &&
          projectedNetCredits !== undefined &&
          projectedNetCredits >= 2 &&
          input.playerView.own.credits >= setupCreditCost &&
          input.playerView.own.clicks >= advanceClickCost
        ) {
          signals.push({
            kind: "develop_campaign",
            needId: `economy-counter-cashout:${card.instanceId}:advance`,
            sourceInstanceId: card.instanceId,
            sourceDefinitionId: card.definitionId,
            phase: "advance",
            actionIds: [advanceCandidate.actionId],
            cadence: {
              kind: "counter_cashout_development",
              maximumSetupExecutions: 1,
            },
            payback: {
              projectedCredits: counterCashout.creditsPerCounter,
              setupCreditCost,
              projectedNetCredits,
              horizonTurns: 0,
            },
            completion: {
              kind: "source_phase_reached",
              expectedState: "advancement_counter_added",
            },
            counterCashout: {
              currentAdvancementCounters,
              targetAdvancementCounters: 1,
              creditsPerCounter: counterCashout.creditsPerCounter,
              projectedCashoutCredits: counterCashout.creditsPerCounter,
            },
            urgentForScore: false,
            evidenceCode: "corp_reviewed_counter_cashout_development:advance",
          });
          return;
        }
      } else if (rezCandidate && typeof rezCreditCost === "number") {
        const projectedCredits =
          currentAdvancementCounters * counterCashout.creditsPerCounter;
        const projectedNetCredits = projectedCredits - rezCreditCost;
        if (
          Number.isSafeInteger(projectedCredits) &&
          projectedNetCredits > 0 &&
          input.playerView.own.credits >= rezCreditCost
        ) {
          signals.push({
            kind: "develop_campaign",
            needId: `economy-counter-cashout:${card.instanceId}:rez`,
            sourceInstanceId: card.instanceId,
            sourceDefinitionId: card.definitionId,
            phase: "rez",
            actionIds: [rezCandidate.actionId],
            cadence: {
              kind: "counter_cashout_development",
              maximumSetupExecutions: 1,
            },
            payback: {
              projectedCredits,
              setupCreditCost: rezCreditCost,
              projectedNetCredits,
              horizonTurns: 0,
            },
            completion: {
              kind: "source_phase_reached",
              expectedState: "installed_rezzed",
            },
            counterCashout: {
              currentAdvancementCounters,
              targetAdvancementCounters: currentAdvancementCounters,
              creditsPerCounter: counterCashout.creditsPerCounter,
              projectedCashoutCredits: projectedCredits,
            },
            urgentForScore: false,
            evidenceCode: "corp_reviewed_counter_cashout_development:rez",
          });
          return;
        }
      }
    }
    if (
      definition?.side !== "corp" ||
      (definition.type !== "asset" && !runIncome) ||
      hint?.planRoles?.includes("remote_asset_economy") !== true ||
      hint.quality?.hintReviewed !== true ||
      hint.quality.strategyCovered !== true ||
      hint.quality.needsHumanReview === true
    ) {
      return;
    }
    const income = readCampaignIncome(
      input,
      card,
      hint,
      runIncome,
      !!startRezChoiceBinding,
    );
    if (!income) return;
    const { cadence } = income;
    if (
      phase === "rez" &&
      cadence !== "automatic_start_of_turn" &&
      cadence !== "unsuccessful_run" &&
      input.playerView.timingPoint !== "corp_action.main" &&
      !startRezChoiceBinding
    ) {
      return;
    }
    const baselineHorizonTurns =
      cadence === "repeatable_action_income" &&
      currentServerId !== undefined &&
      reservedScoreServerIds.has(currentServerId)
        ? 1
        : 3;
    const expectedSemanticActionType =
      phase === "install"
        ? "install.card"
        : startRezChoiceBinding
          ? "choice.resolve"
          : "corp_window.rez";
    const campaignCandidates = (
      startRezChoiceBinding
        ? [candidatesById.get(startRezChoiceBinding.actionId)].filter(
            (entry) => entry !== undefined,
          )
        : sourceCandidates
    ).filter(
      (candidate) =>
        (startRezChoiceBinding
          ? candidate.actionId === startRezChoiceBinding.actionId
          : candidate.sourceCardInstanceId === card.instanceId &&
            candidate.sourceDefinitionId === card.definitionId) &&
        candidate.semanticActionType === expectedSemanticActionType &&
        candidate.costProfile.costKnownStatus === "known" &&
        Number.isSafeInteger(candidate.costProfile.creditCost) &&
        (candidate.costProfile.creditCost as number) >= 0 &&
        Number.isSafeInteger(candidate.costProfile.clickCost) &&
        candidate.costProfile.additionalCosts.length === 0,
    );
    const restrictedQuotes =
      phase === "rez" && currentServerId && !startRezChoiceBinding
        ? (input.corpRestrictedCreditRouteQuotes ?? []).filter(
            (quote) =>
              quote.consumer.actionType === "rez_card" &&
              !quote.consumer.availableBeforePayout &&
              quote.consumer.sourceCardInstanceId === card.instanceId &&
              quote.consumer.serverId === currentServerId &&
              quote.request.stateVersion === input.playerView.stateVersion,
          )
        : [];
    // A projected consumer is a descriptor, not a fabricated current LegalAction.
    const routes = [
      ...campaignCandidates.map((candidate) => ({
        candidate,
        quote: undefined,
      })),
      ...restrictedQuotes.map((quote) => ({ candidate: undefined, quote })),
    ];
    for (const { candidate, quote } of routes) {
      const action = candidate && actionsById.get(candidate.actionId);
      const targetServerId =
        currentServerId ??
        (candidate ? economyCampaignTarget(action, candidate) : undefined);
      if (!targetServerId) continue;
      const price =
        phase === "install" && candidate
          ? readEconomyInstallationPrice(input, action, candidate, card, targetServerId)
          : undefined;
      const installation = price?.status === "payable" ? price : undefined;
      const actionCost = startRezChoiceBinding
        ? (startRezOption!.metadata!.creditCost as number)
        : quote
          ? quote.consumer.creditCost + quote.payoutGeneralCreditCost
          : (candidate!.costProfile.creditCost as number);
      const check: CampaignCheck | undefined = campaignChecks && candidate
        ? {
            version: input.playerView.stateVersion, action: candidate.actionId,
            source: card.instanceId, definition: card.definitionId, site: targetServerId, phase,
            ...(startRezChoiceBinding ? { option: startRezChoiceBinding.selectedOptionId } : {}),
            income, credits: input.playerView.own.credits,
            actionCost,
            ...(price ? { installation: price } : {}),
            result: "campaign_price_unavailable",
          }
        : undefined;
      if (check) campaignChecks!.push(check);
      // Only a currently quoted rez can rely on the current fort. Installation
      // changes the board and must be reconsidered from its own next window.
      const fort =
        phase === "rez" && isRemoteServerId(targetServerId)
          ? input.playerView.servers.find((s) => s.id === targetServerId)
          : undefined;
      const iceProtection =
        fort &&
        cadence === "automatic_start_of_turn" &&
        !startRezChoiceBinding &&
        income.finitePoolCredits > 0
          ? campaignIceProtection(input, fort, actionCost)
          : undefined;
      if (check && iceProtection) check.iceProtection = iceProtection;
      const tryDeferredStart = () => {
        if (
          !candidate ||
          cadence !== "automatic_start_of_turn" ||
          income.finitePoolCredits <= 0 ||
          ("startCondition" in income && income.startCondition !== undefined) ||
          !Number.isSafeInteger(definition.trashCost) ||
          (phase === "install" &&
            (!price ||
              (price.status !== "payable" && price.status !== "unpayable"))) ||
          reservedScoreServerIds.has(targetServerId) ||
          scoreProjects.some(
            (project) => project.sameTurnCloseout || project.deadlinePressure,
          )
        )
          return;
        const remote = input.playerView.servers.find(
          (server) => server.id === targetServerId,
        );
        if (
          phase === "install" &&
          remote?.root.some((entry) => !entry.known || entry.type !== "upgrade")
        )
          return;
        const immediateGeneral =
          corpGeneralCredits(input.playerView.own) - actionCost;
        const clickCost = candidate.costProfile.clickCost!;
        centralReserve ??= corpFundedCentralProtectionReserve(input);
        if (
          immediateGeneral < centralReserve ||
          corpCentralRezShortfall(input, centralDefenseAllocation, {
            credits: immediateGeneral,
            clicks: input.playerView.own.clicks - clickCost,
            corpCreditGainDebt: input.playerView.own.corpCreditGainDebt ?? 0,
          })
        )
          return;
        const futureRezCredits =
          phase === "install" && price && "rezCredits" in price
            ? price.rezCredits
            : 0;
        const futureRezFundingGap = Math.max(
          0,
          futureRezCredits - (immediateGeneral - centralReserve),
        );
        let fundingDelayTurns = 0;
        if (futureRezFundingGap > 0) {
          const basic = candidates.find((c) =>
            corpExactCurrentBasicLiquidCreditCandidate(input, c),
          );
          if (
            !basic ||
            basic.economyProjection?.reliability !== "guaranteed" ||
            basic.economyProjection.grossLiquidCreditGain !== 1
          )
            return;
          let remaining =
            futureRezFundingGap +
            (input.playerView.own.corpCreditGainDebt ?? 0) -
            (input.playerView.own.clicks - clickCost);
          const flexible = input.playerView.own.corpFutureFlexibleClicks ?? [];
          for (const clicks of flexible) {
            if (remaining <= 0) break;
            remaining -= Math.max(
              0,
              clicks - (fundingDelayTurns === 0 ? reservedNextTurnClicks : 0),
            );
            fundingDelayTurns++;
          }
          if (remaining > 0) return;
        }
        const deferredStart = deferredStartCampaign({
          input,
          serverId: targetServerId,
          ...(iceProtection ? { iceProtection } : {}),
          pool: income.finitePoolCredits,
          payout: income.payoutCreditsPerExecution,
          installCredits: phase === "install" ? actionCost : 0,
          futureRezCredits,
          futureRezFundingGap,
          fundingDelayTurns,
          requiredLiquidReserve: centralReserve,
          currentRezCredits: phase === "rez" ? actionCost : 0,
          setupClicks: clickCost,
          trashCredits: definition.trashCost!,
        });
        if (!deferredStart) return;
        const protection = ordinaryCampaignProtection(deferredStart.trashEffort);
        if (!protection) return;
        const campaign: (typeof signals)[number] = {
          kind: "develop_campaign",
          needId: `economy-campaign:${card.instanceId}:${phase}:${targetServerId}`,
          sourceInstanceId: card.instanceId,
          sourceDefinitionId: card.definitionId!,
          phase,
          actionIds: [candidate.actionId],
          deferredStart,
          ...(startRezChoiceBinding ? { startRezChoiceBinding } : {}),
          cadence: { kind: cadence, maximumSetupExecutions: 1 },
          // Only the current cost belongs to this plan. No conditional payout
          // is counted toward current spendable funds or a later paid rez.
          payback: {
            projectedCredits: 0,
            setupCreditCost: actionCost,
            projectedNetCredits: -actionCost - clickCost,
            horizonTurns: 0,
          },
          completion: {
            kind: "source_phase_reached",
            expectedState:
              phase === "install" ? "installed_unrezzed" : "installed_rezzed",
          },
          urgentForScore: false,
          evidenceCode: `corp_deferred_start_campaign:${phase}:${targetServerId}:${protection}`,
        };
        signals.push(campaign);
        if (check) {
          check.need = campaign.needId;
          check.deferredStart = deferredStart;
          check.result = "campaign_grouped";
          observed!.set(campaign, check);
        }
      };
      if (phase === "install" && !installation) {
        tryDeferredStart();
        continue;
      }
      const setupCreditCost = actionCost + (installation?.rezCredits ?? 0);
      // Installation alone is not a funded economy route. Future payouts cannot
      // pay the rez that makes them available.
      // Delayed income cannot pay for protection needed before that payout.
      // Guaranteed immediate positive conversions are admitted above.
      const creditsAfterSetup = installation
        ? installation.generalCreditsAfterSetup
        : quote
          ? quote.consumer.generalCreditsRemainingAfterConsumer
          : Math.min(
              corpGeneralCredits(input.playerView.own),
              input.playerView.own.credits - setupCreditCost,
            );
      centralReserve ??= corpFundedCentralProtectionReserve(input);
      const setupActionCost = quote
        ? quote.consumer.clickCost + quote.payoutClickCost
        : (candidate!.costProfile.clickCost as number);
      if (check) check.setup = {
        credits: setupCreditCost, clicks: setupActionCost,
        remainingGeneral: creditsAfterSetup, centralReserve,
      };
      const paybackInput = {
        ...income,
        input,
        serverId: targetServerId,
        baselineHorizonTurns,
        reservedNextTurnClicks,
        setupCreditCost,
        setupActionCost,
      };
      if (creditsAfterSetup < centralReserve) {
        if (check) {
          check.result = "campaign_consumes_rez_reserve";
          // Isolate this gate for the private report, without admitting the route.
          if (compareReserves)
            check.reserveComparison = assessCorpEconomyAssetPayback(paybackInput) ?? null;
        }
        tryDeferredStart();
        continue;
      }
      // Conditional run income cannot fund a central stop. The full setup,
      // including its click, must preserve the same reachable reserve as Defense.
      const shortfall = runIncome && corpCentralRezShortfall(input, centralDefenseAllocation, {
        credits: creditsAfterSetup,
        clicks: input.playerView.own.clicks - paybackInput.setupActionCost,
        corpCreditGainDebt: input.playerView.own.corpCreditGainDebt ?? 0,
      });
      if (shortfall) {
        if (check) {
          check.shortfall = shortfall;
          check.result = "campaign_loses_central_protection";
          if (compareReserves)
            check.reserveComparison = assessCorpEconomyAssetPayback(paybackInput) ?? null;
        }
        continue;
      }
      // A paid early rez of an exposed finite campaign loses the full cost
      // if the Runner trashes before its first payout. In a controller that
      // really offers late paid windows, wait rather than buying that risk.
      // A Runner may end early or create a mandatory window; waiting then
      // forfeits the payout rather than inventing a later action.
      if (
        phase === "rez" &&
        candidate &&
        !quote &&
        !startRezChoiceBinding &&
        cadence === "automatic_start_of_turn" &&
        income.finitePoolCredits > 0 &&
        !("startCondition" in income && income.startCondition !== undefined) &&
        input.playerView.timingPoint === "corp_action.main" &&
        (input as AiDecisionInputWithDeckCapabilities)
          .corpLateCampaignWindowAvailable === true &&
        actionCost > 0 &&
        candidate.costProfile.clickCost === 0 &&
        Number.isSafeInteger(definition.trashCost) &&
        !reservedScoreServerIds.has(targetServerId) &&
        !scoreProjects.some((p) => p.sameTurnCloseout || p.deadlinePressure) &&
        fort?.ice.every((ice) => !ice.rezzed) &&
        ["full_turn_paid_trash", "readily_paid_trash", "funded_ice"].includes(
          campaignTrashEffort(
            input,
            targetServerId,
            definition.trashCost!,
            iceProtection,
          ).route,
        )
      ) {
        if (check) check.result = "campaign_wait_for_paid_runner_window";
        continue;
      }

      let payback = assessCorpEconomyAssetPayback(paybackInput);
      if (!payback) {
        if (check) check.result = "campaign_horizon_unknown";
        continue;
      }
      if (check) check.payback = payback;
      if (payback.projectedNetCredits < 0) {
        if (check) check.result = "campaign_net_loss";
        tryDeferredStart();
        continue;
      }
      // Break-even is useful only for an already installed, reusable source
      // that can repay the entire rez before the next opposing action.
      if (
        payback.projectedNetCredits === 0 &&
        !(
          phase === "rez" &&
          cadence === "repeatable_action_income" &&
          candidate &&
          !startRezChoiceBinding &&
          setupCreditCost > 0 &&
          payback.protectionState === "unprotected" &&
          payback.riskAdjustedHorizonTurns === 1 &&
          !reservedScoreServerIds.has(targetServerId) &&
          payback.unadjustedProjectedCredits > payback.projectedCredits
        )
      ) {
        if (check) check.result = "campaign_break_even";
        tryDeferredStart();
        continue;
      }
      // The fort's funded path already accounts for the Central rez reserve.
      // A paid setup would change that quote before the Runner gets a turn.
      const maturity =
        phase === "install" &&
        cadence === "finite_pool" &&
        setupCreditCost === 0
          ? remoteProjects.find(
              (project) =>
                project.target.status === "bound" &&
                project.target.serverId === targetServerId &&
                project.maturity.observedAtStateVersion ===
                  input.playerView.stateVersion,
            )?.maturity
          : undefined;
      const fundedLightProtection =
        maturity?.knowledge === "known" &&
        remotePathMeetsProtectionTarget(maturity.fundedPath, "light");
      const reservedFortFunding =
        phase === "install" &&
        definition.type === "asset" &&
        reservedScoreServerIds.has(targetServerId);
      if (reservedFortFunding) {
        const exhaustion = payback.projectedExhaustion;
        const remote = input.playerView.servers.find(
          (server) => server.id === targetServerId,
        );
        const sameFortScores = scoreProjects.filter(
          (project) =>
            project.phase === "install_agenda" &&
            project.serverId === targetServerId,
        );
        const netCash = payback.projectedCredits - setupCreditCost;
        if (
          cadence !== "finite_pool" ||
          !corpRezHostedCreditPayoutProfile(card.definitionId, true)
            ?.trashesWhenEmpty ||
          !remote ||
          !remote.root.every(
            (entry) => entry.known && entry.type === "upgrade",
          ) ||
          sameFortScores.some(
            (project) =>
              project.feasible ||
              project.deadlinePressure ||
              project.sameTurnCloseout,
          )
        ) {
          if (check) check.result = "campaign_reserved_site";
          continue;
        }
        const emptiesBeforeScore =
          exhaustion !== undefined &&
          exhaustion.remainingFlexibleClicks >= 1 &&
          input.playerView.own.stackOrRdCount > exhaustion.turnsFromNow + 1 &&
          sameFortScores.some((project) => {
            const gap =
              project.fundingMilestone?.remainingGap ?? project.fundingGap;
            if (check) (check.siteGaps ??= []).push({
              project: project.projectId, required: gap ?? null, available: netCash,
            });
            return typeof gap === "number" && gap > 0 && gap <= netCash;
          });
        if (!emptiesBeforeScore) {
          if (
            !fundedLightProtection ||
            input.playerView.own.stackOrRdCount <= 1 ||
            sameFortScores.length === 0
          ) {
            if (check) check.result = "campaign_site_funding_unproven";
            continue;
          }
          // A later agenda can replace the asset in its ordinary install action.
          // Credit only the income earned before the next Runner gets priority.
          const current = assessCorpEconomyAssetPayback({
            ...paybackInput,
            baselineHorizonTurns: 1,
          });
          if (check) check.beforeReplacement = current ?? null;
          if (!current || current.projectedNetCredits <= 0) {
            if (check) check.result = current
              ? "campaign_replacement_no_profit"
              : "campaign_replacement_horizon_unknown";
            continue;
          }
          if (
            !sameFortScores.every((project) =>
              scoreInstallWaitsBeyondCampaignPayouts(
                project,
                input.playerView.stateVersion,
                current.projectedCredits,
                (!maturity.rezSearchIncomplete &&
                  !maturity.stagedTargetReached &&
                  maturity.stagedPath.accessStatus !== "conditional" &&
                  maturity.stagedPath.accessStatus !== "unknown") ||
                  (maturity.minimumRezFundingGap !== undefined &&
                    maturity.minimumRezFundingGap > current.projectedCredits),
              ),
            )
          ) {
            if (check) check.result = "campaign_score_wait_unproven";
            continue;
          }
          payback = current;
        }
      }
      const campaign: (typeof signals)[number] = {
        kind: "develop_campaign",
        needId: `economy-campaign:${card.instanceId}:${phase}:${targetServerId}`,
        sourceInstanceId: card.instanceId,
        sourceDefinitionId: card.definitionId,
        phase,
        actionIds: candidate ? [candidate.actionId] : [],
        ...(quote
          ? {
              restrictedCreditNeed: {
                needId: `economy-rez-funding:${card.instanceId}:${targetServerId}`,
                gap: quote.consumer.creditCost - input.playerView.own.credits,
                quotes: [quote],
              },
            }
          : {}),
        ...(startRezChoiceBinding ? { startRezChoiceBinding } : {}),
        cadence: {
          kind: cadence,
          maximumSetupExecutions: 1,
        },
        payback: {
          projectedCredits: payback.projectedCredits,
          setupCreditCost: payback.setupCreditCost,
          projectedNetCredits: payback.projectedNetCredits,
          horizonTurns: payback.riskAdjustedHorizonTurns,
          unadjustedProjectedCredits: payback.unadjustedProjectedCredits,
          projectedOpportunityCostCredits:
            payback.projectedOpportunityCostCredits,
        },
        riskAdjustment: {
          serverId: payback.serverId,
          ...(fundedLightProtection
            ? { fundedLightProtection: true as const }
            : {}),
          protectionState: payback.protectionState,
          baselineHorizonTurns: payback.baselineHorizonTurns,
          riskAdjustedHorizonTurns: payback.riskAdjustedHorizonTurns,
          projectedPayoutExecutions: payback.projectedPayoutExecutions,
          evidenceCodes: payback.evidenceCodes,
        },
        completion: {
          kind: "source_phase_reached",
          expectedState:
            phase === "install" ? "installed_unrezzed" : "installed_rezzed",
        },
        urgentForScore: false,
        evidenceCode: reservedFortFunding
          ? `corp_finite_campaign_funds_reserved_fort:${targetServerId}`
          : `corp_visible_economy_campaign:${phase}:${targetServerId}:${payback.protectionState}`,
      };
      signals.push(campaign);
      if (check) {
        check.need = campaign.needId;
        check.result = "campaign_grouped";
        observed!.set(campaign, check);
      }
    }
  };

  for (const card of input.playerView.own.gripOrHq) {
    addCampaign(card, "install");
  }
  for (const server of input.playerView.servers) {
    for (const card of server.root) {
      if (card.rezzed !== true) addCampaign(card, "rez", server.id);
    }
  }
  const pendingStartRezChoice = input.playerView.pendingChoice;
  const admittedStartRezCampaign = signals.some(
    (signal) =>
      signal.kind === "develop_campaign" &&
      signal.startRezChoiceBinding !== undefined,
  );
  if (
    !admittedStartRezCampaign &&
    pendingStartRezChoice?.side === "corp" &&
    pendingStartRezChoice.kind === "select_option" &&
    isChoiceSourceOf(pendingStartRezChoice.source, "corp_start.rez") &&
    pendingStartRezChoice.stateVersion === input.playerView.stateVersion
  ) {
    const passOption = pendingStartRezChoice.options.find(
      (option) =>
        option.id === "pass" &&
        option.value === "pass" &&
        option.selectable !== false,
    );
    const resolveAction = input.legalActions.find((action) => {
      const [requirement] = action.choiceRequirements ?? [];
      return (
        action.type === "resolve_choice" &&
        action.side === "corp" &&
        action.source === "game_rule" &&
        action.expiresAtStateVersion === input.playerView.stateVersion &&
        action.choiceRequirements?.length === 1 &&
        requirement?.choiceId === pendingStartRezChoice.choiceId &&
        requirement.minSelections === 1 &&
        requirement.maxSelections === 1 &&
        requirement.optionIds.length === pendingStartRezChoice.options.length &&
        pendingStartRezChoice.options.every((option) =>
          requirement.optionIds.includes(option.id),
        )
      );
    });
    if (passOption && resolveAction) {
      signals.push({
        kind: "resolve_start_rez_choice",
        needId: `start-rez-choice:${pendingStartRezChoice.choiceId}`,
        actionIds: [resolveAction.actionId],
        choiceId: pendingStartRezChoice.choiceId,
        selectedOptionId: "pass",
        observedAtStateVersion: input.playerView.stateVersion,
        optionIds: pendingStartRezChoice.options.map((option) => option.id),
        urgentForScore: false,
        evidenceCode: "corp_start_rez_declined_without_admitted_campaign",
      });
    }
  }
  const admitted: CorpCorePlanDomain["economyNeeds"] = [];
  const groupedSignals = new Map<
    string,
    CorpCorePlanDomain["economyNeeds"][number]
  >();
  for (const signal of signals) {
    const existing = groupedSignals.get(signal.needId);
    if (
      existing?.kind === "develop_campaign" &&
      signal.kind === "develop_campaign" &&
      existing.restrictedCreditNeed &&
      signal.restrictedCreditNeed
    ) {
      existing.restrictedCreditNeed.quotes.push(
        ...signal.restrictedCreditNeed.quotes,
      );
    } else if (!existing) groupedSignals.set(signal.needId, signal);
  }
  for (const signal of groupedSignals.values()) {
    if (signal.kind !== "develop_campaign") {
      admitted.push(signal);
      continue;
    }
    const actionPriorityClass = corpEconomyPriorityClass(signal);
    if (signal.restrictedCreditNeed) {
      const quotes = signal.restrictedCreditNeed.quotes.filter(
        (quote) =>
          assessCorpSpendAgainstScoreFundingMilestones({
            currentCredits: input.playerView.own.credits,
            actionCreditCost:
              quote.consumer.generalCreditsRequired +
              quote.payoutGeneralCreditCost,
            actionPriorityClass,
            scoreProjects,
          }).preservesMilestone,
      );
      if (quotes.length > 0 && signal.restrictedCreditNeed.gap > 0) {
        const need = { ...signal.restrictedCreditNeed, quotes };
        admitted.push({ ...signal, restrictedCreditNeed: need });
        admitted.push({
          kind: "parent_funding",
          needId: need.needId,
          gap: need.gap,
          actionIds: quotes.map((quote) => quote.request.payoutActionId),
          parentPlanModuleId: "corp.economy" as const,
          parentPlanInstanceId: planInstanceIdForProposal({
            moduleId: "corp.economy",
            dedupeKey: signal.needId,
          }),
          parentNeedId: need.needId,
          parentPriorityClass: actionPriorityClass,
          restrictedCreditFunding: quotes,
          urgentForScore: false,
          evidenceCode: "corp_exact_restricted_credit_economy_rez_funding",
        });
      }
      continue;
    }
    const actionIds = signal.actionIds.filter((actionId) => {
      const candidate = candidatesById.get(actionId);
      if (!candidate) return false;
      const actionCreditCost =
        signal.phase === "install" || signal.startRezChoiceBinding !== undefined
          ? signal.payback.setupCreditCost
          : candidate.costProfile.creditCost;
      const assessment = assessCorpSpendAgainstScoreFundingMilestones({
        currentCredits: input.playerView.own.credits,
        actionCreditCost,
        actionPriorityClass,
        scoreProjects,
      });
      // A deferred campaign's future income cannot replace already committed
      // agenda protection before the Runner turn. Check the same current
      // custody floor here, before a speculative paid rez owns the only
      // productive head and prevents a normal turn completion.
      const own = input.playerView.own;
      const cost = candidate.costProfile;
      const action = actionsById.get(actionId);
      const projection = candidate.economyProjection;
      const closingDeferredRez =
        signal.phase === "rez" && signal.deferredStart !== undefined &&
        signal.cadence.kind === "automatic_start_of_turn" && signal.startRezChoiceBinding === undefined &&
        input.playerView.activeSide === "corp" && input.playerView.timingPoint === "corp_action.main" &&
        !input.playerView.pendingChoice && !input.playerView.run && own.clicks === 0 &&
        (own.installRezOnlyCredits ?? 0) === 0 && (own.corpCreditGainDebt ?? 0) === 0 &&
        currentCorpCreditObligation(input) === undefined &&
        candidate.actorSide === "corp" && candidate.stateVersion === input.playerView.stateVersion &&
        candidate.actionType === "rez_card" && candidate.semanticActionType === "corp_window.rez" &&
        actionMatchesCurrentDecision(input, action) && action?.type === "rez_card" && action.payload?.rootRez === true &&
        action.source === signal.sourceInstanceId && action.source === candidate.sourceCardInstanceId && action.payload.cardId === action.source &&
        candidate.sourceDefinitionId === signal.sourceDefinitionId && action.targetRequirements.length === 0 &&
        (action.choiceRequirements?.length ?? 0) === 0 && cost.costKnownStatus === "known" && cost.paidBy === "corp" &&
        cost.clickCost === 0 && cost.additionalCosts.length === 0 && typeof actionCreditCost === "number" &&
        Number.isSafeInteger(actionCreditCost) && actionCreditCost > 0 && actionCreditCost <= own.credits &&
        signal.payback.setupCreditCost === actionCreditCost && action.costs.length === 1 &&
        Object.keys(action.costs[0]!).length === 1 && action.costs[0]!.credits === actionCreditCost &&
        projection?.kind === "non_economy" && projection.creditRestriction === "general" &&
        projection.creditCost === actionCreditCost && projection.clickCost === 0 &&
        (projection.grossLiquidCreditGain ?? 0) === 0 && (projection.netLiquidCreditGain ?? 0) === 0 &&
        projection.restrictedCreditPayout === undefined && exactCreditDelta(candidate, undefined, 0) === -actionCreditCost;
      const custody = closingDeferredRez
        ? corpAgendaSafekeepingCreditReserve(input, scoreProjects, actionPriorityClass)
        : undefined;
      const custodyBlocked = custody !== undefined && typeof actionCreditCost === "number" &&
        own.credits - actionCreditCost < Math.min(own.credits, custody);
      const check = observed?.get(signal);
      if (check) {
        check.score = { ...assessment, spend: actionCreditCost! };
        if (custody !== undefined && typeof actionCreditCost === "number")
          check.custody = { required: custody, remaining: own.credits - actionCreditCost };
        check.result = !assessment.preservesMilestone ? "campaign_score_reserve" :
          custodyBlocked ? "campaign_agenda_custody_reserve" : "campaign_admitted";
      }
      return assessment.preservesMilestone && !custodyBlocked;
    });
    if (actionIds.length > 0) admitted.push({ ...signal, actionIds });
  }
  return admitted;
}

function corpCounterCashoutProfile(
  definitionId: number,
): { creditsPerCounter: number } | undefined {
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  if (
    hint?.planRoles?.includes("remote_asset_economy") !== true ||
    hint.conditions?.some(
      (condition) => condition.kind === "requires_advancement_counter",
    ) !== true ||
    hint.effects?.some(
      (effect) =>
        effect.kind === "economy" &&
        effect.timing === "action" &&
        effect.scope === "corp" &&
        effect.target === "economy.corp_counter_cashout",
    ) !== true ||
    hint.effects?.some(
      (effect) =>
        effect.kind === "advanceable_economy" &&
        effect.timing === "action" &&
        effect.scope === "remote" &&
        effect.resource === "advancement_counters",
    ) !== true
  ) {
    return undefined;
  }
  const creditEffects = (hint.effects ?? []).filter(
    (effect) =>
      effect.kind === "advanceable_economy" &&
      effect.timing === "action" &&
      effect.scope === "remote" &&
      effect.resource === "credits" &&
      Number.isSafeInteger(effect.amount) &&
      (effect.amount as number) > 0,
  );
  if (creditEffects.length !== 1) return undefined;
  return { creditsPerCounter: creditEffects[0]!.amount as number };
}

function refusedConversion(
  checks: IncomeRefusal[] | undefined,
  candidate: ActionSemanticCandidate,
  kind: IncomeRefusal["kind"],
  reason: IncomeRefusal["reason"],
): never[] {
  if (checks && candidate.actionType === kind && candidate.sourceCardInstanceId &&
      candidate.semanticActionType === "economy.gain_credit") {
    if (candidate.stateVersion === undefined) throw Error("corp_offers:missing_conversion_version");
    checks.push({
      action: candidate.actionId,
      source: candidate.sourceCardInstanceId,
      version: candidate.stateVersion,
      kind,
      reason,
    });
  }
  return [];
}

export function corpImmediateOperationEconomyConversions(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  checks?: IncomeRefusal[],
): CorpEconomyImmediateOperationSignal[] {
  const legalActionsById = currentLegalActionsById(input);
  const signals = candidates.flatMap((candidate) => {
    const sourceInstanceId = candidate.sourceCardInstanceId;
    const sourceDefinitionId = candidate.sourceDefinitionId;
    const action = legalActionsById.get(candidate.actionId);
    const origin = action && visibleCorpOperationSource(input,action);
    const sourceCard = origin?.card;
    const projection = candidate.economyProjection;
    const grossLiquidCreditGain = projection?.grossLiquidCreditGain;
    const netLiquidCreditGain = projection?.netLiquidCreditGain;
    if (
      !sourceInstanceId ||
      !sourceDefinitionId ||
      !sourceCard?.known ||
      sourceCard.definitionId !== sourceDefinitionId ||
      visibleKnownCardType(input, sourceCard) !== "operation" ||
      action?.type !== "play_operation" ||
      candidate.sourceKind !== "card" ||
      candidate.semanticActionType !== "economy.gain_credit"
    ) return refusedConversion(checks, candidate, "play_operation", "source");
    if (
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length > 0 ||
      candidate.targetContext?.selectedTargets.length ||
      candidate.projectionIssues.length > 0 ||
      candidate.hardGates.some((gate) => gate.status === "block")
    ) return refusedConversion(checks, candidate, "play_operation", "action");
    if (
      projection?.kind !== "immediate_liquid" ||
      projection.timing !== "immediate" ||
      projection.creditRestriction !== "general" ||
      projection.payoutMode !== "fixed" ||
      projection.reliability !== "guaranteed" ||
      projection.source !== "legal_action_payload" ||
      projection.confidence !== "high"
    ) return refusedConversion(checks, candidate, "play_operation", "payout");
    if (
      !corpCandidatePreservesVoluntaryDrawHorizon(input, candidate)
    ) return refusedConversion(checks, candidate, "play_operation", "draw_horizon");
    if (
      projection.cardsConsumed !== origin?.handConsumption ||
      !Number.isSafeInteger(projection.clickCost) ||
      projection.clickCost !== candidate.costProfile.clickCost ||
      projection.clickCost <= 0 ||
      !Number.isSafeInteger(projection.creditCost) ||
      projection.creditCost !== candidate.costProfile.creditCost ||
      projection.creditCost < 0 ||
      typeof grossLiquidCreditGain !== "number" ||
      !Number.isSafeInteger(grossLiquidCreditGain) ||
      typeof netLiquidCreditGain !== "number" ||
      !Number.isSafeInteger(netLiquidCreditGain)
    ) return refusedConversion(checks, candidate, "play_operation", "terms");
    if (
      netLiquidCreditGain < 2
    ) return refusedConversion(checks, candidate, "play_operation", "low_yield");
    if (
      grossLiquidCreditGain - projection.creditCost !== netLiquidCreditGain ||
      !Number.isSafeInteger(projection.cardsDrawn) ||
      projection.cardsDrawn < 0 ||
      projection.cardsDrawn > input.playerView.own.stackOrRdCount ||
      !Number.isSafeInteger(projection.netHandDelta) ||
      projection.netHandDelta !==
        projection.cardsDrawn - projection.cardsConsumed
    ) return refusedConversion(checks, candidate, "play_operation", "terms");
    if (
      input.playerView.own.credits < projection.creditCost ||
      input.playerView.own.clicks < projection.clickCost
    ) return refusedConversion(checks, candidate, "play_operation", "capacity");
    if (
      projection.cardsDrawn === 0 &&
      projection.netHandDelta >= 0 &&
      corpVisibleLiquidityDemandTarget(input) > 0 &&
      input.playerView.own.credits >= corpVisibleLiquidityDemandTarget(input)
    ) {
      return refusedConversion(checks, candidate, "play_operation", "demand_met");
    }
    return [
      {
        kind: "convert_immediate_operation",
        needId: `economy-immediate-operation:${sourceInstanceId}`,
        sourceInstanceId,
        sourceDefinitionId,
        actionIds: [candidate.actionId],
        conversion: {
          clickCost: projection.clickCost,
          creditCost: projection.creditCost,
          grossLiquidCreditGain,
          netLiquidCreditGain,
          cardsDrawn: projection.cardsDrawn,
          cardsConsumed: origin!.handConsumption,
          netHandDelta: projection.netHandDelta,
          payoutMode: "fixed",
          reliability: "guaranteed",
          source: "legal_action_payload",
        },
        cadence: {
          kind: "single_action",
          maximumConversions: 1,
        },
        completion: {
          kind: "source_consumed",
        },
        urgentForScore: false,
        evidenceCode: `corp_engine_certified_immediate_operation_conversion:${sourceDefinitionId}`,
      } satisfies CorpEconomyImmediateOperationSignal,
    ];
  });
  return groupedConversions(input, signals, checks, "play_operation");
}

function groupedConversions<T extends CorpEconomyImmediateOperationSignal | CorpEconomyVisibleCardWithdrawalSignal>(
  input: AiDecisionInput,
  signals: T[],
  checks: IncomeRefusal[] | undefined,
  kind: IncomeRefusal["kind"],
) {
  const kept = uniqueBy(signals, (signal) => signal.needId);
  if (checks && kept.length !== signals.length) {
    for (const signal of signals) {
      if (kept.includes(signal)) continue;
      checks.push({
        action: signal.actionIds[0]!, source: signal.sourceInstanceId,
        version: input.playerView.stateVersion, kind, reason: "grouped",
      });
    }
  }
  return kept;
}

export function corpVisibleCardEconomyWithdrawals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  options?: {
    checks?: IncomeRefusal[];
    slotReleaseActionIds?: ReadonlySet<string>;
    reservedNextTurnClicks?: number;
  },
): CorpEconomyVisibleCardWithdrawalSignal[] {
  const visibleSourceCardsById = new Map<
    string,
    {
      card: VisibleCard;
      sourceZone: "installed_root" | "score_area";
    }
  >([
    ...input.playerView.servers.flatMap((server) =>
      server.root.map(
        (card) =>
          [
            card.instanceId,
            { card, sourceZone: "installed_root" as const },
          ] as const,
      ),
    ),
    ...input.playerView.own.scoreArea.map(
      (card) =>
        [card.instanceId, { card, sourceZone: "score_area" as const }] as const,
    ),
  ]);
  const legalActionsById = currentLegalActionsById(input);
  const signals = candidates.flatMap((candidate) => {
    const sourceInstanceId = candidate.sourceCardInstanceId;
    const visibleSource = sourceInstanceId
      ? visibleSourceCardsById.get(sourceInstanceId)
      : undefined;
    const sourceCard = visibleSource?.card;
    const sourceZone = visibleSource?.sourceZone;
    const sourceDefinitionId =
      candidate.sourceDefinitionId ?? sourceCard?.definitionId;
    const action = legalActionsById.get(candidate.actionId);
    const projection = candidate.economyProjection;
    const hostedCreditTakeMode = action?.payload?.hostedCreditTakeMode;
    const hostedCreditTakeAmount = action?.payload?.hostedCreditTakeAmount;
    const advancementCounterCount = action?.payload?.advancementCounterCount;
    const amountPerAdvancementCounter =
      action?.payload?.cardImplementationAmountPerAdvancementCounter;
    const grossLiquidCreditGain = projection?.grossLiquidCreditGain;
    const netLiquidCreditGain = projection?.netLiquidCreditGain;
    const hint = sourceDefinitionId
      ? AI_HINTS_BY_CARD.get(sourceDefinitionId)
      : undefined;
    // An exact current all-pool payout needs no finite on-rez pool model.
    // Action-loaded banks bind their public bits to the Engine payout instead.
    const exactCurrentAllHostedCreditPayout =
      action?.payload?.cardImplementationTakesHostedCredits === true &&
      hostedCreditTakeMode === "all" &&
      typeof hostedCreditTakeAmount === "number" &&
      Number.isSafeInteger(hostedCreditTakeAmount) &&
      hostedCreditTakeAmount > 0 &&
      hostedCreditTakeAmount === sourceCard?.counters?.bit;
    const sourceTrashProfile =
      corpSourceTrashActionIncomeProfile(sourceDefinitionId);
    const repeatableProfile = [
      sourceZone === "score_area"
        ? corpScoredActionIncomeProfile(sourceDefinitionId)
        : corpRepeatableActionIncomeProfile(sourceDefinitionId),
      sourceZone === "installed_root" ? sourceTrashProfile : undefined,
    ].find(
      (profile) =>
        profile !== undefined &&
        profile.capabilityKey === action?.payload?.cardImplementationAbilityKey,
    );
    const repeatablePayout =
      repeatableProfile &&
      (sourceZone === "installed_root" ||
        (sourceZone === "score_area" &&
          projection?.clickCost === repeatableProfile.actions &&
          projection.creditCost === 0)) &&
      sourceCard?.rezzed === true &&
      sourceCard.maintenance !== true &&
      action?.type === "activated_card_ability" &&
      action.payload?.effectKind === "gain_credits" &&
      action.payload.cardImplementationCapabilityBindingKind ===
        "card_spec_capability_key" &&
      candidate.abilityBindingMethod === "canonical_capability_id" &&
      action.payload.cardImplementationAbilityKey ===
        repeatableProfile.capabilityKey &&
      candidate.abilityKey === repeatableProfile.capabilityKey &&
      action.payload.cardImplementationAbilityId === candidate.abilityId &&
      action.payload.gainCreditsAmount === repeatableProfile.credits
        ? {
            payoutSource:
              repeatableProfile === sourceTrashProfile
                ? ("fixed_source_cashout" as const)
                : ("repeatable_action_income" as const),
            expectedGrossCreditGain: repeatableProfile.credits,
          }
        : undefined;
    const renewablePayout = currentCorpRenewableCounterPayout(input, action);
    const sourceIsAdmitted =
      sourceZone === "score_area"
        ? sourceCard?.known === true &&
          visibleKnownCardType(input, sourceCard) === "agenda"
        : sourceZone === "installed_root" &&
          sourceCard?.known === true &&
          sourceCard.rezzed === true &&
          visibleKnownCardType(input, sourceCard) === "asset" &&
          (renewablePayout !== undefined ||
            (hint?.planRoles?.includes("remote_asset_economy") === true &&
              hint.quality?.hintReviewed === true &&
              hint.quality.strategyCovered === true &&
              hint.quality.needsHumanReview !== true &&
              sourceDefinitionId !== undefined &&
              (repeatablePayout !== undefined ||
                exactCurrentAllHostedCreditPayout ||
                corpHostedCreditBankProfile(sourceDefinitionId) !== undefined ||
                corpCounterCashoutProfile(sourceDefinitionId) !== undefined)));
    const hostedCreditPayout =
      action?.payload?.cardImplementationTakesHostedCredits === true &&
      (hostedCreditTakeMode === "up_to_amount_if_available" ||
        hostedCreditTakeMode === "all") &&
      typeof hostedCreditTakeAmount === "number" &&
      Number.isSafeInteger(hostedCreditTakeAmount) &&
      hostedCreditTakeAmount > 0
        ? {
            payoutSource: "hosted_credit_pool" as const,
            expectedGrossCreditGain: hostedCreditTakeAmount,
          }
        : undefined;
    const advancementCounterPayout =
      sourceZone === "installed_root" &&
      sourceCard?.rezzed === true &&
      sourceDefinitionId !== undefined &&
      corpCounterCashoutProfile(sourceDefinitionId) !== undefined &&
      action?.payload?.cardImplementationEconomyKind ===
        "gain_credits_per_advancement_counter_on_source" &&
      typeof advancementCounterCount === "number" &&
      Number.isSafeInteger(advancementCounterCount) &&
      advancementCounterCount >= 0 &&
      advancementCounterCount === (sourceCard.advancementCounters ?? 0) &&
      typeof amountPerAdvancementCounter === "number" &&
      Number.isSafeInteger(amountPerAdvancementCounter) &&
      amountPerAdvancementCounter > 0 &&
      Number.isSafeInteger(
        advancementCounterCount * amountPerAdvancementCounter,
      ) &&
      action.payload?.gainCreditsAmount ===
        advancementCounterCount * amountPerAdvancementCounter
        ? {
            payoutSource: "advancement_counter_cashout" as const,
            expectedGrossCreditGain:
              advancementCounterCount * amountPerAdvancementCounter,
          }
        : undefined;
    const declaredCounterCashoutAction =
      sourceZone === "installed_root" &&
      sourceCard?.rezzed === true &&
      sourceDefinitionId !== undefined &&
      corpCounterCashoutProfile(sourceDefinitionId) !== undefined &&
      action?.type === "activated_card_ability" &&
      action.source === sourceInstanceId &&
      action.payload?.cardId === sourceInstanceId &&
      action.payload?.cardImplementationEconomyKind ===
        "gain_credits_per_advancement_counter_on_source";
    if (
      declaredCounterCashoutAction &&
      advancementCounterPayout === undefined
    ) {
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((entry) => entry.type),
        unresolvedActionIds: [candidate.actionId],
        owner: "rules_contract",
        removalCondition:
          "Project the current advancement-counter count and exact total payout on the Engine LegalAction before the Corp economy plan may assess this cashout.",
      });
    }
    const admittedPayout =
      renewablePayout ??
      hostedCreditPayout ??
      advancementCounterPayout ??
      repeatablePayout;
    const expectedPayoutMode =
      hostedCreditTakeMode === "all" ? "all_available" : "fixed";
    if (
      !sourceInstanceId ||
      !sourceDefinitionId ||
      !sourceCard ||
      !sourceZone ||
      !sourceIsAdmitted ||
      sourceCard.definitionId !== sourceDefinitionId ||
      (candidate.sourceDefinitionId !== undefined &&
        candidate.sourceDefinitionId !== sourceDefinitionId) ||
      action?.type !== "activated_card_ability" ||
      action.source !== sourceInstanceId ||
      action.payload?.cardId !== sourceInstanceId ||
      !admittedPayout ||
      (hostedCreditTakeMode === "all" && !exactCurrentAllHostedCreditPayout) ||
      candidate.sourceKind !== "card" ||
      candidate.semanticActionType !== "economy.gain_credit"
    ) return refusedConversion(options?.checks, candidate, "activated_card_ability", "source");
    if (
      candidate.costProfile.costKnownStatus !== "known" ||
      (candidate.costProfile.additionalCosts.length > 0 && !renewablePayout) ||
      candidate.targetContext?.selectedTargets.length ||
      candidate.projectionIssues.some(
        (issue) => issue !== "ability_unresolved",
      ) ||
      candidate.hardGates.some((gate) => gate.status === "block")
    ) return refusedConversion(options?.checks, candidate, "activated_card_ability", "action");
    if (
      projection?.kind !== "immediate_liquid" ||
      projection.timing !== "immediate" ||
      projection.creditRestriction !== "general" ||
      projection.payoutMode !== expectedPayoutMode ||
      projection.reliability !== "guaranteed" ||
      projection.source !== "legal_action_payload" ||
      projection.confidence !== "high"
    ) return refusedConversion(options?.checks, candidate, "activated_card_ability", "payout");
    if (
      projection.cardsConsumed !== 0 ||
      projection.cardsDrawn !== 0 ||
      projection.netHandDelta !== 0 ||
      !Number.isSafeInteger(projection.clickCost) ||
      projection.clickCost !== candidate.costProfile.clickCost ||
      (projection.clickCost <= 0 && !renewablePayout) ||
      !Number.isSafeInteger(projection.creditCost) ||
      projection.creditCost !== candidate.costProfile.creditCost ||
      projection.creditCost < 0 ||
      typeof grossLiquidCreditGain !== "number" ||
      !Number.isSafeInteger(grossLiquidCreditGain) ||
      grossLiquidCreditGain !== admittedPayout.expectedGrossCreditGain ||
      typeof netLiquidCreditGain !== "number" ||
      !Number.isSafeInteger(netLiquidCreditGain)
    ) return refusedConversion(options?.checks, candidate, "activated_card_ability", "terms");
    if (
      (netLiquidCreditGain <= projection.clickCost &&
        !options?.slotReleaseActionIds?.has(candidate.actionId))
    ) return refusedConversion(options?.checks, candidate, "activated_card_ability", "low_yield");
    if (
      grossLiquidCreditGain - projection.creditCost !== netLiquidCreditGain
    ) return refusedConversion(options?.checks, candidate, "activated_card_ability", "terms");
    if (
      input.playerView.own.credits < projection.creditCost ||
      input.playerView.own.clicks < projection.clickCost
    ) return refusedConversion(options?.checks, candidate, "activated_card_ability", "capacity");
    const payoutServer = input.playerView.servers.find((server) =>
      server.root.some((card) => card.instanceId === sourceInstanceId),
    );
    const remainingPoolCredits = sourceCard.counters?.bit;
    const withdrawalPayback =
      admittedPayout.payoutSource === "hosted_credit_pool" &&
      payoutServer &&
      Number.isSafeInteger(remainingPoolCredits) &&
      remainingPoolCredits! > 0 &&
      projection.creditCost === 0
        ? assessCorpEconomyAssetPayback({
            input,
            serverId: payoutServer.id,
            cadence: "finite_pool",
            baselineHorizonTurns: 3,
            finitePoolCredits: remainingPoolCredits!,
            ...(options?.reservedNextTurnClicks !== undefined
              ? { reservedNextTurnClicks: options.reservedNextTurnClicks }
              : {}),
            payoutCreditsPerExecution: grossLiquidCreditGain,
            payoutActionCost: projection.clickCost,
            setupCreditCost: 0,
            setupActionCost: 0,
          })
        : undefined;
    return [
      {
        kind: "convert_visible_card_payout",
        needId: `economy-visible-card-payout:${sourceInstanceId}`,
        sourceInstanceId,
        sourceDefinitionId,
        sourceZone,
        actionIds: [candidate.actionId],
        ...(withdrawalPayback
          ? {
              withdrawalCampaign: {
                remainingPoolCredits: remainingPoolCredits!,
                projectedPayoutExecutions:
                  withdrawalPayback.projectedPayoutExecutions,
                projectedNetCredits: withdrawalPayback.projectedNetCredits,
                horizonTurns: withdrawalPayback.riskAdjustedHorizonTurns,
                evidenceCodes: withdrawalPayback.evidenceCodes,
              },
            }
          : {}),
        conversion: {
          clickCost: projection.clickCost,
          creditCost: projection.creditCost,
          grossLiquidCreditGain,
          netLiquidCreditGain,
          cardsDrawn: 0,
          cardsConsumed: 0,
          netHandDelta: 0,
          payoutMode: expectedPayoutMode,
          reliability: "guaranteed",
          source: "legal_action_payload",
          payoutSource: admittedPayout.payoutSource,
          ...(admittedPayout.payoutSource === "hosted_credit_pool"
            ? {
                hostedCreditTakeMode: hostedCreditTakeMode as
                  | "up_to_amount_if_available"
                  | "all",
              }
            : {}),
        },
        cadence: {
          kind: "single_action_revalidate",
          maximumConversions: 1,
        },
        completion: {
          kind: "source_pool_revalidated",
        },
        urgentForScore: false,
        evidenceCode: `corp_engine_certified_visible_card_payout:${sourceDefinitionId}`,
      } satisfies CorpEconomyVisibleCardWithdrawalSignal,
    ];
  });
  return groupedConversions(input, signals, options?.checks, "activated_card_ability");
}

export function corpImmediateOperationThresholdPreparations(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  payouts = corpVisibleCardEconomyWithdrawals(input, candidates),
): CorpEconomyOperationThresholdSignal[] {
  const { own } = input.playerView;
  const { clicks, corpCreditGainDebt } = own;
  const currentCredits = corpGeneralCredits(own);
  if (clicks < 1) return [];
  const byAction = new Map(
    payouts.map((payout) => [payout.actionIds[0], payout]),
  );
  const options = candidates.flatMap((candidate) => {
    const payout = byAction.get(candidate.actionId);
    if (
      !payout &&
      !corpExactCurrentBasicLiquidCreditCandidate(input, candidate)
    )
      return [];
    if ((payout?.conversion.clickCost ?? 1) >= clicks) return [];
    const gain = exactCreditDelta(candidate, undefined, corpCreditGainDebt);
    if (gain <= 0) return [];
    return [
      {
        actionId: candidate.actionId,
        creditsAfterFunding: currentCredits + gain,
        ...(payout && { payout }),
      },
    ];
  });
  if (!options.length) return [];
  return uniqueBy(
    visibleCorpOperationSources(input).flatMap((card) => {
      if (
        !card.known ||
        !card.definitionId ||
        visibleKnownCardType(input, card) !== "operation" ||
        candidates.some(
          (candidate) =>
            candidate.sourceCardInstanceId === card.instanceId &&
            candidate.actionType === "play_operation",
        )
      ) {
        return [];
      }
      const definition = planningCardFactsByDefinitionId(card.definitionId);
      const hint = AI_HINTS_BY_CARD.get(card.definitionId);
      const operationCreditCost = definition?.cost;
      if (
        definition?.side !== "corp" ||
        definition.type !== "operation" ||
        !Number.isSafeInteger(operationCreditCost) ||
        operationCreditCost === undefined ||
        operationCreditCost <= currentCredits ||
        definition.mechanics.includes("play_operation") !== true ||
        definition.mechanics.includes("gain_credits") !== true ||
        hint?.aiSupportStatus !== "ai_supported" ||
        hint.cardType !== "operation" ||
        hint.quality?.hintReviewed !== true ||
        hint.quality.needsHumanReview === true ||
        hint.roles.includes("economy_operation") !== true ||
        hint.planRoles.includes("recover_economy") !== true ||
        corpImmediateEconomyGainFromHint(hint) === undefined ||
        !Number.isSafeInteger(hint.valueHints?.economy) ||
        (hint.valueHints?.economy ?? 0) < 3 ||
        hint.costProfile?.clicks !== 1 ||
        (hint.conditions?.length ?? 0) > 0 ||
        (hint.targetProfiles?.length ?? 0) > 0
      ) {
        return [];
      }
      const funding = options.filter(
        (option) => option.creditsAfterFunding >= operationCreditCost,
      );
      if (!funding.length) return [];
      return [
        {
          kind: "prepare_immediate_operation",
          needId: `economy-immediate-operation:${card.instanceId}`,
          sourceInstanceId: card.instanceId,
          sourceDefinitionId: card.definitionId,
          actionIds: funding.map((option) => option.actionId),
          funding,
          threshold: {
            currentCredits,
            operationCreditCost,
            fundingGap: operationCreditCost - currentCredits,
          },
          futureConversion: {
            strategicEconomyValue: hint.valueHints!.economy!,
            classification: "reviewed_pure_burst_economy_operation",
            evidenceSource: "reviewed_strategic_hint",
          },
          cadence: {
            kind: "single_funding_action",
            maximumConversions: 1,
          },
          completion: {
            kind: "operation_becomes_legal",
          },
          urgentForScore: false,
          evidenceCode:
            operationCreditCost - currentCredits === 1
              ? `corp_reviewed_operation_one_credit_threshold:${card.definitionId}`
              : `corp_reviewed_operation_funding_threshold:${card.definitionId}`,
        } satisfies CorpEconomyOperationThresholdSignal,
      ];
    }),
    (signal) => signal.needId,
  );
}

function preferProgressPreservingIncome(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  candidates: readonly ActionSemanticCandidate[],
  allowed: string[],
): string[] {
  const reserve = project.continuationReserve;
  const window = reserve?.incomeWindow;
  const milestone = project.fundingMilestone;
  if (
    !window ||
    window.stateVersion !== input.playerView.stateVersion ||
    project.phase !== "advance_agenda" ||
    project.sameTurnCloseout !== window.sameTurnCloseout ||
    project.sameTurnFundingActionIds !== undefined ||
    project.agendaInstanceId !== reserve.agendaCardId ||
    project.serverId !== reserve.serverId ||
    milestone?.deadline !==
      (window.sameTurnCloseout ? "current_turn" : "next_corp_turn") ||
    milestone.targetCredits !== window.targetCredits ||
    milestone.observedCredits !== input.playerView.own.credits
  )
    return allowed;

  const sources = candidates.filter((candidate) =>
    allowed.includes(candidate.actionId),
  );
  const basic = sources.find((candidate) =>
    corpExactCurrentBasicLiquidCreditCandidate(input, candidate),
  );
  if (!basic) return allowed;
  // Only displace basic income if one guaranteed payout fills the same
  // window with more money and no additional cost or consumption.
  const better = corpVisibleCardEconomyWithdrawals(input, sources).some(
    ({ sourceZone, conversion }) =>
      sourceZone === "score_area" &&
      conversion.payoutSource === "repeatable_action_income" &&
      conversion.creditCost === 0 &&
      conversion.clickCost === window.clicks &&
      conversion.netLiquidCreditGain > window.clicks &&
      conversion.netLiquidCreditGain >= milestone.remainingGap,
  );
  return better ? allowed.filter((id) => id !== basic.actionId) : allowed;
}

export function corpRequiredEconomyNeeds(
  input: AiDecisionInput,
  scoreProjects: readonly CorpScoreProjectSignal[],
  defenseNeeds: readonly CorpDefenseSignal[],
  remoteProjects: CorpCorePlanDomain["remoteProjects"],
  ambushes: readonly CorpPlanDomain["ambushes"][number][],
  punishCampaigns: readonly CorpPunishCampaignSignal[],
  immediateFundingActionIds: string[],
  terminalFundingActionIds: string[],
  candidates: readonly ActionSemanticCandidate[],
  comparedScoreProtectionDrawIds: ReadonlySet<string> = new Set(),
  virusPressure: CorpPlanDomain["virusPressure"] = [],
): CorpCorePlanDomain["economyNeeds"] {
  const projectsWithCurrentProtectionSupport = new Set(
    defenseNeeds.flatMap((need) =>
      need.kind === "generic" ||
      (need.kind === "score_protection_draw" &&
        comparedScoreProtectionDrawIds.has(need.defenseId)) ||
      (need.kind === "score_protection_install" && need.effect === "progress")
        ? []
        : [need.parentProjectId],
    ),
  );
  const exactAmbushSetupCardIds = new Set(
    ambushes
      .filter(
        (ambush) =>
          ambush.phase === "install" &&
          ambush.installRoute !== undefined &&
          ambush.installRoute.fundingGap === 0,
      )
      .map((ambush) => ambush.sourceInstanceId),
  );
  const scoreSupport = scoreProjects.flatMap((project) =>
    project.fundingMilestone !== undefined &&
    project.fundingMilestone.remainingGap > 0 &&
    (project.feasible ||
      project.terminalScore ||
      project.conversion?.residentParent === true ||
      project.conversion?.runnerStealIsMatchpoint === true ||
      (project.conversion?.existingRemoteIceCount ?? 0) > 0 ||
      (project.conversion?.realizedStrategySupportCount ?? 0) > 0) &&
    (project.agendaInstanceId === undefined ||
      !exactAmbushSetupCardIds.has(project.agendaInstanceId)) &&
    !projectsWithCurrentProtectionSupport.has(project.projectId)
      ? [
          {
            kind: "parent_funding" as const,
            needId: `score-support:${project.projectId}`,
            gap: project.fundingMilestone.remainingGap,
            actionIds: preferProgressPreservingIncome(
              input,
              project,
              candidates,
              scoreFundingPreservesCounterBanks(
                input,
                project,
                scoreProjects,
                project.sameTurnFundingActionIds?.filter((id) =>
                  candidates.some(
                    (candidate) =>
                      candidate.actionId === id &&
                      corpCandidatePreservesVoluntaryDrawHorizon(
                        input,
                        candidate,
                        corpScoreClosesBeforeMandatoryDraw(project),
                      ),
                  ),
                ) ??
                  (corpScoreClosesBeforeMandatoryDraw(project)
                    ? terminalFundingActionIds
                    : immediateFundingActionIds),
              ),
            ),
            parentPlanModuleId: "corp.score_agenda" as const,
            parentPlanInstanceId: planInstanceIdForProposal({
              moduleId: "corp.score_agenda",
              dedupeKey: project.projectId,
            }),
            parentNeedId: `score-support:${project.projectId}`,
            scoreFundingMilestone: project.fundingMilestone,
            delegatedPriorityClass: corpScorePriorityClass(project),
            urgentForScore: true,
            evidenceCode: project.evidenceCode,
          },
        ]
      : [],
  );
  const defenseReserve = corpDefenseReserveNeeds(
    input,
    defenseNeeds,
    immediateFundingActionIds,
    candidates,
    scoreProjects,
  );
  const remoteFunding = remoteProjects.flatMap((project) => {
    const need = project.need;
    if (
      !project.cadence.open ||
      need?.capability !== "credits" ||
      need.minimum <= 0
    ) {
      return [];
    }
    return [
      {
        kind: "parent_funding" as const,
        needId: need.needId,
        gap: need.minimum,
        actionIds: immediateFundingActionIds,
        parentPlanModuleId: "corp.establish_scoring_remote" as const,
        parentPlanInstanceId: planInstanceIdForProposal({
          moduleId: "corp.establish_scoring_remote",
          dedupeKey: project.projectId,
        }),
        parentNeedId: need.needId,
        parentPriorityClass: "P6" as const,
        urgentForScore: false,
        evidenceCode: project.evidenceCode,
      },
    ];
  });
  const ambushFunding = ambushes.flatMap((ambush) => {
    const defenseFunding = (ambush.defenseNeed?.fundingGap ?? 0) > 0;
    const gap = defenseFunding
      ? ambush.defenseNeed!.fundingGap
      : ambush.installRoute?.fundingGap;
    if (
      (ambush.phase !== "install" && !defenseFunding) ||
      (defenseFunding && input.playerView.run !== undefined) ||
      typeof gap !== "number" ||
      !Number.isSafeInteger(gap) ||
      gap <= 0
    ) {
      return [];
    }
    const needId = ambushFundingNeedId(ambush);
    return [
      {
        kind: "parent_funding" as const,
        needId,
        gap,
        actionIds: immediateFundingActionIds,
        parentPlanModuleId: "corp.ambush_and_bluff" as const,
        parentPlanInstanceId: planInstanceIdForProposal({
          moduleId: "corp.ambush_and_bluff",
          dedupeKey: ambush.ambushId,
        }),
        parentNeedId: needId,
        parentPriorityClass:
          ambush.phase === "install" ? ("P5" as const) : ("P4" as const),
        urgentForScore: false,
        evidenceCode: ambush.evidenceCode,
      },
    ];
  });
  const virusFunding = virusPressure.flatMap((signal) => {
    const needId = signal.fundingNeedId;
    if (
      !needId ||
      !signal.drawRoute?.fundingClicks ||
      !immediateFundingActionIds.includes(signal.actionId)
    )
      return [];
    return [
      {
        kind: "parent_funding" as const,
        needId,
        gap: signal.drawRoute.fundingClicks,
        actionIds: [signal.actionId],
        parentPlanModuleId: "corp.respond_to_virus_pressure" as const,
        parentPlanInstanceId: planInstanceIdForProposal({
          moduleId: "corp.respond_to_virus_pressure",
          dedupeKey: signal.pressureId,
        }),
        parentNeedId: needId,
        parentPriorityClass: "P2" as const,
        urgentForScore: false,
        evidenceCode: signal.evidenceCode,
      },
    ];
  });
  const punishFunding = punishCampaigns.flatMap((campaign) => {
    const route = campaign.routeContract;
    if (
      !route ||
      route.quoteStatus !== "complete" ||
      route.horizon !== "fund" ||
      route.fundingGap <= 0 ||
      route.fundingActionIds.length === 0
    ) {
      return [];
    }
    return [
      {
        kind: "parent_funding" as const,
        needId: route.fundingNeedId,
        gap: route.fundingGap,
        actionIds: route.fundingActionIds,
        parentPlanModuleId: "corp.punish_campaign" as const,
        parentPlanInstanceId: planInstanceIdForProposal({
          moduleId: "corp.punish_campaign",
          dedupeKey: campaign.campaignId,
        }),
        parentNeedId: route.fundingNeedId,
        parentPriorityClass: punishCampaignPriority(campaign),
        urgentForScore: false,
        evidenceCode: campaign.evidenceCode,
      },
    ];
  });
  return uniqueBy(
    [
      ...scoreSupport,
      ...defenseReserve,
      ...remoteFunding,
      ...ambushFunding,
      ...punishFunding,
      ...virusFunding,
    ],
    (signal) => signal.needId,
  );
}
