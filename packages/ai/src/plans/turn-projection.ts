import { actionCreditCost } from "../runtime/action-cost";
import { isStandardEndTurnCandidate } from "./plan-early-end-turn";
import { currentPublicityProof } from "../runner/terminal-win/terminal-win-publicity";
import { territorySearchFacts } from "../actions/territory-search-facts";
import { runnerHardwareSalvageFacts } from "../actions/runner-hardware-salvage-facts";
import { coreDamageRepairFacts } from "../actions/runner-core-damage-repair-facts";
import { discardPriceHqInspectionFacts } from "../actions/discard-price-hq-inspection-facts";
import {
  currentRunnerReserveTradePreparation,
  currentRunnerReserveTradeSelection,
} from "../actions/runner-reserve-trade-facts";
import { currentAccessPaymentChoicePrice } from "../corp/ambush/access-target-expiry";
import { automaticRunIncomeFacts } from "../corp/economy/automatic-run-income-choice";
import { currentRunnerSparePartMemoryFacts } from "../actions/runner-spare-part-memory-facts";
import { currentRunnerInstalledCardCostQuote } from "../actions/runner-installed-card-cost-quote";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import { currentCorpIceReserveSelection } from "../corp/defense/ice-reserve";
import { currentCorpRootToHqSelection } from "../corp/defense/root-to-hq";
import { currentRootRezPreparationFacts } from "../actions/root-rez-preparation-facts";
import { currentRunnerActivatedDrawFacts } from "../actions/runner-activated-draw-facts";
import { inputAfterRunnerRunAction } from "../actions/runner-run-action-quote";
import { corpInstalledCardCostQuote, isChoiceSourceOf } from "@netgrid/shared";
import { currentOverloadAdvancementPlacementCost } from "./tactical-plan-corp-score-conversion";
import { currentRunnerInformationRepairFacts } from "../actions/runner-information-repair-facts";
import { currentPostBreakDerezRepairFacts } from "../actions/post-break-derez-repair-facts";
import { currentCentralMultiaccessRepairFacts } from "../actions/central-multiaccess-repair-facts";
import { currentRunnerHandRepairFacts } from "../actions/runner-maintenance-hand-repair-facts";
import {
  boundMaintenancePreventionOption,
  isMaintenancePreventionChoice,
} from "../runner/run-window/maintenance-prevention-choice";
import { currentUpgradeExchangeChoicePrice } from "../corp/hand-management/upgrade-exchange-facts";
import { currentCorpHandArchiveChoicePrice } from "../corp/hand-management/hand-archive-choice-facts";
import { currentCorpHqRetainPaymentChoicePrice } from "../runtime/corp-hq-retain-payment-facts";
import {
  currentCorpHandArchiveAbility,
  currentCorpHandArchiveRestoration,
} from "../actions/corp-hand-archive-facts";
import { currentIncomeRepairQuote } from "../actions/maintenance-income-repair-facts";
import { validateIceMaintenanceRepairQuote } from "../actions/ice-maintenance-repair-facts";
import { currentMaintenanceBreakFacts } from "../actions/maintenance-break-facts";
import { currentPostPassCounterFacts } from "../actions/post-pass-counter-facts";
import { currentContinuingPostPassDerezFacts } from "../actions/post-pass-derez-facts";
import { currentRunnerBreakerRepairFacts } from "../actions/maintenance-breaker-repair-facts";
import { currentMaintenanceRepairEffectFacts } from "../actions/maintenance-repair-effect-facts";
import { currentRunnerEncounterIceStrengthFacts } from "../actions/runner-encounter-ice-strength-facts";
import { currentScoredIceInstallSelection } from "../corp/defense/scored-ice-install";
import {
  currentRunnerProgramSwapFacts,
  currentRunnerProgramSwapInstallProjection,
} from "../actions/runner-program-swap-facts";
import { currentPreEncounterInstallFacts } from "../actions/pre-encounter-install-facts";
import {
  currentDefenseIceRezPayment,
  currentDefenseIceRezPaymentChoice,
} from "../corp/defense/ice-rez-payment-current";
import type { AiDecisionInput, Side, VisibleCard } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { validateMaintenanceAccessQuote } from "../actions/maintenance-access-facts";
import { validateMaintenancePreparationQuote } from "../actions/maintenance-preparation-facts";
import { validatePostPassIceMoveQuote } from "../actions/post-pass-ice-move-quote";
import { currentRunnerPrepaidRunQuote } from "../actions/runner-prepaid-run-facts";
import { exactImmediateHandDelta } from "../actions/action-candidate-facts";
import { costProfileForAction } from "../actions/action-cost-timing";
import { remoteTrashQuotedDedicatedCredits } from "../runtime/remote-trash-cost";
import { projectRunnerEncounterCashCost } from "../actions/runner-encounter-cost-projection";
import { randomBreakOrDamageRiskProfileForDefinitionId } from "../actions/risk-action-projection";
import { boundOperationFreeRezQuote } from "../corp/defense/corp-defense-rez-support-facts";
import { currentCostlessCorpIceRezGain } from "../runtime/corp-exact-ice-rez-route";
import { currentRunBypassesIce } from "../run-analysis/current-run-bypass";
import { visibleRunnerRunOnlyCredits } from "../run-analysis/visible-run-credit-budget";
import { currentPayOrEndRunEncounterFacts } from "../actions/current-pay-or-end-run-encounter-facts";
import type {
  PlanningRulesContext,
  PlanningStateIdentity,
  CanonicalLegalActionInvocation,
} from "./turn-planning-contracts";
import { turnPlanningFingerprint } from "./turn-planning-contracts";
import {
  currentSelfDamageOutcome,
  type CurrentSelfDamageOutcome,
} from "./current-self-damage-outcome";

export const PROJECTED_DECISION_FRAME_SCHEMA_VERSION =
  "projected-decision-frame-v1" as const;
export const TURN_PROJECTION_DELTA_SCHEMA_VERSION =
  "turn-projection-delta-v1" as const;

export type ProjectionValueRange = {
  minimum: number;
  maximum: number;
};

export type ProjectionUncertainty = {
  code: string;
  detail?: string;
};

export type ProjectedHandDisposition =
  | "current_plan_route"
  | "support_for_need"
  | "blocked_but_developable"
  | "campaign_hold"
  | "redundant"
  | "currently_dead"
  | "discard_candidate"
  | "assessment_unknown";

export type ProjectedKnownZoneState = {
  zoneId: string;
  instanceIds: string[];
};

export type ProjectedKnownBoardCard = {
  instanceId: string;
  zoneId: string;
  serverId?: string;
  advancement: number;
};

export type ProjectedResourceReservation = {
  reservationId: string;
  ownerPlanInstanceId: string;
  resourceKind: "credit" | "action" | "card" | "server_slot";
  amount: number;
};

export type ProjectedPlanProgress = {
  planInstanceId: string;
  phase: string;
  milestone: string;
  viability: string;
};

export type ProjectedRestrictedActionToken = {
  tokenId: string;
  remaining: number;
  allowedActionTypes: string[];
  expiresAt: string;
};

export type NeedHitProbabilityBand = {
  needId: string;
  minimumProbability: number;
  maximumProbability: number;
};

export type BoundaryResidualTurnValueBasis =
  | "remaining_capacity"
  | "open_need_hit_distribution"
  | "hand_quality_distribution"
  | "public_outcome_distribution";

export type TurnBoundaryKind =
  | "private_observation"
  | "public_random_outcome"
  | "opponent_response_window"
  | "engine_continuation"
  | "projection_not_supported"
  | "projected_plan_discovery_required";

export type BoundaryActionAssessment = {
  boundaryKind: TurnBoundaryKind;
  immediateOutcomeCodes: string[];
  remainingActionCapacityAfterBoundary: ProjectionValueRange;
  postBoundaryOptionality: ProjectionValueRange & {
    unit:
      | "usable_actions"
      | "need_hit_probability"
      | "hand_quality_band"
      | "public_outcome_band";
  };
  residualTurnValueBasis: BoundaryResidualTurnValueBasis;
  hitProbabilityBands?: NeedHitProbabilityBand[];
  uncertainty: ProjectionUncertainty[];
  assumptionIds: string[];
};

export type BoundCurrentStepProjection = {
  closesRunnerActions?: true;
  liquidCreditCost: number;
  /** A movement may stop at another window before the entry payment. */
  encounterEntryCreditDelta?: ProjectionValueRange;
  /** Current bound standard gain after allocation, before Engine debt settlement. */
  corpStandardCreditGain?: number;
  /** Engine-quoted net change; credit interception is already settled. */
  corpNetRezCreditGain?: number;
  /** Actual current Runner gain, quoted by the native credit owner. */
  runnerCreditGain?: number;
  handCountDelta?: number;
  /** Cards lost on a failed random break are unknown until resolution. */
  randomBreakHandDelta?: ProjectionValueRange;
  boundaryKind: TurnBoundaryKind;
  immediateOutcomeCodes?: string[];
  selfDamageOutcome?: CurrentSelfDamageOutcome;
  /** One currently bound hand installation; the Engine continuation forces a fresh frame. */
  handInstall?: { cardInstanceId: string; handCapacityDelta: number };
  /** Exact current compound-hand movement; an Engine continuation ends this projection. */
  knownZoneMoves?: TurnProjectionDelta["knownZoneMoves"];
  handCapacityDelta?: number;
};

/** Certifies the payment of one current action whose full result needs a fresh frame. */
export function boundCurrentStepProjection(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  invocation?: CanonicalLegalActionInvocation,
  options: { requiresObservedState?: boolean; terminalWin?: boolean } = {},
): BoundCurrentStepProjection | undefined {
  const archiveChoice = invocation?.boundChoices.find(
    (b) => b.choiceId === input.playerView.pendingChoice?.choiceId,
  )?.value;
  const archiveOptions =
    archiveChoice?.kind === "target_list"
      ? archiveChoice.values.map((v) => v.id)
      : archiveChoice?.kind === "string"
        ? [archiveChoice.value]
        : undefined;
  const cost = candidate.costProfile;
  const runPayment =
    input.side === "runner" &&
    input.playerView.run &&
    candidate.actionType === "continue_run" &&
    (cost.creditCost ?? 0) > 0;
  const breakerPayment =
    input.side === "runner" &&
    input.playerView.run?.phase === "encounter_ice" &&
    (candidate.actionType === "pump_breaker" ||
      candidate.actionType === "break_subroutine") &&
    (cost.creditCost ?? 0) > 0;
  const programInstallPayment =
    input.side === "runner" &&
    input.playerView.timingPoint === "runner_action.main" &&
    !input.playerView.run &&
    candidate.actionType === "install_card" &&
    (cost.creditCost ?? 0) > 0;
  const eventPayment =
    input.side === "runner" &&
    input.playerView.timingPoint === "runner_action.main" &&
    !input.playerView.run &&
    candidate.actionType === "play_event" &&
    (cost.creditCost ?? 0) > 0;
  const tagPayment =
    input.side === "runner" &&
    candidate.actionType === "remove_tag" &&
    input.playerView.own.tags > 0 &&
    (cost.creditCost ?? 0) > 0;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (
    !action ||
    action.side !== input.side ||
    action.type !== candidate.actionType ||
    action.expiresAtStateVersion !== candidate.stateVersion ||
    action.expiresAtStateVersion !== input.playerView.stateVersion
  )
    return undefined;

  if (
    input.side === "runner" &&
    action.type === "break_subroutine" &&
    action.timingPoint === "run.encounter_ice" &&
    input.playerView.timingPoint === action.timingPoint &&
    input.playerView.run?.phase === "encounter_ice" &&
    action.payload?.breakerId === action.source &&
    cost.creditCost === 0 &&
    cost.clickCost === 0 &&
    cost.additionalCosts.length === 0
  ) {
    const breaker = input.playerView.own.rig?.find(
      (card) => card.known && card.instanceId === action.source,
    );
    const risk = randomBreakOrDamageRiskProfileForDefinitionId(
      breaker?.definitionId,
    );
    if (risk)
      return {
        liquidCreditCost: 0,
        randomBreakHandDelta: range(
          0 - Math.min(input.playerView.own.gripOrHq.length, risk.maxSingleFailureDamage),
          0,
        ),
        boundaryKind: "public_random_outcome",
        immediateOutcomeCodes: ["random_break_or_damage"],
      };
  }
  if (
    input.side === "corp" &&
    action.type === "play_operation" &&
    action.payload?.operationFreeRezRunQuoteJson !== undefined &&
    isNonNegativeInteger(cost.creditCost)
  ) {
    const post = boundOperationFreeRezQuote(input, action);
    const income = post?.complete ? post.creditGainOnRez : undefined;
    if (income && income.creditsBefore === input.playerView.own.credits - cost.creditCost)
      return {
        liquidCreditCost: cost.creditCost,
        corpNetRezCreditGain: income.creditsAfter - input.playerView.own.credits,
        boundaryKind: "engine_continuation",
        immediateOutcomeCodes: ["bound_operation_ice_rez_income"],
      };
  }
  if (
    input.side === "corp" &&
    action.type === "rez_ice" &&
    cost.creditCost === 0 &&
    cost.clickCost === 0 &&
    cost.additionalCosts.length === 0
  ) {
    const gain = currentCostlessCorpIceRezGain(input, candidate);
    if (gain !== undefined)
      return {
        liquidCreditCost: 0,
        corpNetRezCreditGain: gain,
        boundaryKind: "engine_continuation",
        immediateOutcomeCodes: ["bound_costless_ice_rez_income"],
      };
  }
  const run = input.playerView.run;
  if (
    input.side === "runner" &&
    input.playerView.timingPoint === "run.jack_out_window" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.type === "continue_run" &&
    action.source === "game_rule" &&
    action.costs.length === 0 &&
    !action.payload &&
    cost.creditCost === 0 &&
    cost.additionalCosts.length === 0 &&
    run?.phase === "movement" &&
    run.position?.kind === "ice" &&
    !run.bypassFirstIceRemaining &&
    run.encounterTaxForFutureIce !== undefined &&
    run.encounterTaxForFutureIce > 0
  ) {
    const position = run.position;
    const ice = input.playerView.servers.find(
      (server) => server.id === position.serverId,
    )?.ice[position.iceIndex];
    if (ice?.known && ice.rezzed && !currentRunBypassesIce(run, ice.instanceId)) {
      // The public tax is due on entry, not on declaring continuation.
      // Corp reactions, bypass or payment windows may still precede entry.
      const maximumCash = Math.min(
        input.playerView.own.credits,
        Math.max(0, run.encounterTaxForFutureIce - visibleRunnerRunOnlyCredits(run)),
      );
      return {
        liquidCreditCost: 0,
        encounterEntryCreditDelta: range(0 - maximumCash, 0),
        boundaryKind: "engine_continuation",
        immediateOutcomeCodes: ["pending_encounter_entry_tax"],
      };
    }
  }

  const accessed = input.playerView.run?.accessedCard;
  const dedicatedTrashCredits =
    action.type === "trash_accessed_card" &&
    accessed?.known &&
    action.timingPoint === input.playerView.timingPoint &&
    candidate.actorSide === input.side &&
    candidate.sourceCardInstanceId === action.source
      ? remoteTrashQuotedDedicatedCredits(action, accessed)
      : 0;
  const accessPrice = currentAccessPaymentChoicePrice(
    input,
    action,
    archiveOptions,
  );
  if (accessPrice)
    return {
      liquidCreditCost: accessPrice.credits,
      boundaryKind: "engine_continuation",
      immediateOutcomeCodes: ["bound_access_payment"],
    };
  const trade = currentRunnerReserveTradeSelection(
    input,
    action,
    archiveOptions,
  );
  if (trade)
    return {
      liquidCreditCost: trade.poolCost,
      runnerCreditGain: trade.gain,
      handCountDelta: trade.kind === "return" ? 1 : 0,
      boundaryKind: "engine_continuation",
      immediateOutcomeCodes: [`reserve_trade_${trade.kind}`],
    };
  const tradePreparation = currentRunnerReserveTradePreparation(input, action);
  if (tradePreparation)
    return {
      liquidCreditCost: 0,
      handCountDelta: -(
        Number(tradePreparation.profile.fromZone === "grip") +
        Number(!!tradePreparation.material)
      ),
      boundaryKind: "engine_continuation",
      knownZoneMoves: [
        ...(tradePreparation.profile.fromZone === "grip"
          ? [
              {
                instanceId: tradePreparation.target.instanceId,
                fromZoneId: "own_hand" as const,
                toZoneId: "projected_committed" as const,
              },
            ]
          : []),
        ...(tradePreparation.material
          ? [
              {
                instanceId: tradePreparation.material.instanceId,
                fromZoneId: "own_hand" as const,
                toZoneId: "projected_committed" as const,
              },
            ]
          : []),
      ],
      immediateOutcomeCodes: ["reserve_trade_prepared_no_current_income"],
    };
  const income = automaticRunIncomeFacts(input);
  if (income && income.action.actionId === action.actionId) {
    const selected =
      archiveOptions?.length === 1
        ? income.choice.options.find((o) => o.id === archiveOptions[0])
        : undefined;
    if (!selected)
      throw new TurnProjectionError("candidate_not_projectable", [
        "automatic_income_option_not_bound",
      ]);
    return {
      liquidCreditCost: 0,
      corpStandardCreditGain:
        income.opened.requestedCredits - selected.metadata!.amount!,
      boundaryKind: "engine_continuation",
      immediateOutcomeCodes: ["bound_unsuccessful_run_income"],
    };
  }
  const sparePart = currentRunnerSparePartMemoryFacts(input, action);
  if (sparePart)
    return {
      liquidCreditCost: 0,
      boundaryKind: "engine_continuation",
      immediateOutcomeCodes: ["spare_part_memory_prepared"],
    };

  const completion = action.corpTurnCompletionQuote;
  if (completion && completion.transition !== "engine_continuation") {
    return {
      liquidCreditCost: completion.creditsPaid,
      boundaryKind: "engine_continuation",
      immediateOutcomeCodes: [`corp_turn_completion:${completion.transition}`],
    };
  }

  const encounterStrength = currentRunnerEncounterIceStrengthFacts(
    input,
    action,
  );
  const postPassCounters = currentPostPassCounterFacts(input, action);
  const handChoicePrice =
    currentUpgradeExchangeChoicePrice(input, action, archiveOptions) ??
    currentCorpHandArchiveChoicePrice(input, action, archiveOptions) ??
    currentCorpHqRetainPaymentChoicePrice(input, action, archiveOptions);
  const handArchive =
    currentCorpHandArchiveAbility(input, action) ??
    currentCorpHandArchiveRestoration(input, action);
  const rescue = currentCorpRootToHqSelection(input);
  const iceReserve = currentCorpIceReserveSelection(input);
  if (
    !encounterStrength &&
    !postPassCounters &&
    !(
      action.type === "resolve_choice" && isMaintenancePreventionChoice(input)
    ) &&
    !handChoicePrice &&
    rescue?.action.actionId !== action.actionId &&
    iceReserve?.action.actionId !== action.actionId &&
    !handArchive &&
    dedicatedTrashCredits === 0 &&
    !runPayment &&
    !breakerPayment &&
    !programInstallPayment &&
    !eventPayment &&
    !tagPayment &&
    action.corpIceRezPaymentQuote === undefined &&
    !(
      action.type === "resolve_choice" &&
      input.playerView.pendingChoice?.corpIceRezPayment !== undefined
    ) &&
    action.runnerActivatedDrawQuote === undefined &&
    action.runnerMaintenanceHandRepairQuote === undefined &&
    currentRunnerBreakerRepairFacts(input, action) === undefined &&
    currentRunnerInformationRepairFacts(input, action) === undefined &&
    currentPostBreakDerezRepairFacts(input, action) === undefined &&
    currentCentralMultiaccessRepairFacts(input, action) === undefined &&
    action.corpMaintenancePreparationQuote === undefined &&
    action.corpIceMaintenanceRepairQuote === undefined &&
    action.maintenanceIncomeRepairQuote === undefined &&
    action.runnerPrepaidRunQuote === undefined &&
    cost.additionalCosts.every((field) => field === "agendaPointCost") &&
    !options.requiresObservedState
  )
    return undefined;
  const extras = cost.additionalCosts.filter(
    (field) => field !== "agendaPointCost",
  );

  const quoted = costProfileForAction(action);
  if (
    action.type === "score_agenda" &&
    action.payload?.corpScoreCreditOutcomeQuoteComplete === false &&
    extras.length === 0
  ) {
    if (!isNonNegativeInteger(quoted.creditCost))
      throw new Error("corp_score_credit_cost_quote_missing");
    return {
      liquidCreditCost: quoted.creditCost,
      boundaryKind: "engine_continuation",
    };
  }
  const expectedCost = projectRunnerEncounterCashCost(input, {
    ...candidate,
    costProfile: quoted,
  }).costProfile;
  const expectedCreditCost = expectedCost.creditCost;
  const currentEncounterPayment =
    input.side === "runner" &&
    input.playerView.timingPoint === "run.encounter_ice" &&
    input.playerView.run?.phase === "encounter_ice" &&
    (action.type === "pump_breaker" || action.type === "break_subroutine");
  if (
    !isNonNegativeInteger(quoted.creditCost) ||
    !isNonNegativeInteger(expectedCreditCost) ||
    !isNonNegativeInteger(quoted.clickCost) ||
    cost.creditCost !== expectedCreditCost ||
    (currentEncounterPayment &&
      cost.hostedCreditCost !== expectedCost.hostedCreditCost) ||
    cost.clickCost !== quoted.clickCost ||
    cost.agendaPointCost !== quoted.agendaPointCost ||
    cost.additionalCosts.length !== quoted.additionalCosts.length ||
    cost.additionalCosts.some(
      (field, index) => field !== quoted.additionalCosts[index],
    )
  )
    return undefined;

  // The native price is gross. Only the remainder after this target's
  // restricted payment must be available as cash in the current frame.
  if (dedicatedTrashCredits > 0) {
    if (
      quoted.trashCost !== quoted.creditCost ||
      cost.trashCost !== quoted.trashCost ||
      quoted.clickCost !== 0 ||
      cost.additionalCosts.length !== 0
    )
      return undefined;
    return {
      liquidCreditCost: quoted.creditCost - dedicatedTrashCredits,
      boundaryKind: "engine_continuation",
    };
  }

  const rootPreparation =
    input.side === "corp" && action.type === "install_card"
      ? currentRootRezPreparationFacts(input, action)
      : undefined;
  if (
    rootPreparation?.quote.stage === "prepare_source_install" &&
    rootPreparation.quote.kind !== "unavailable" &&
    extras.length === 0
  )
    return {
      liquidCreditCost: rootPreparation.quote.sourceInstallCost!.credits,
      boundaryKind: "engine_continuation",
    };

  const activatedDraw = currentRunnerActivatedDrawFacts(input, action);
  if (
    activatedDraw &&
    (activatedDraw.cost.maintenanceSourceCardId
      ? extras.length === 1 && extras[0] === "maintenanceSourceCardId"
      : extras.length === 0)
  )
    return {
      liquidCreditCost: activatedDraw.cost.credits,
      boundaryKind: "private_observation",
      handCapacityDelta:
        activatedDraw.handLimitAfterCosts - activatedDraw.handLimitBefore,
    };

  const sourceBreak =
    action.type === "break_subroutine"
      ? inputAfterRunnerRunAction(input, action)
      : undefined;
  if (
    sourceBreak?.quote.complete &&
    extras.length === 1 &&
    extras[0] === "trashInstalledCardId"
  ) {
    return {
      liquidCreditCost: sourceBreak.quote.payment.normalCreditsSpent,
      boundaryKind: "engine_continuation",
      handCapacityDelta:
        sourceBreak.quote.after.own.maxHandSize -
        input.playerView.own.maxHandSize,
    };
  }
  const runnerInstalledCost = currentRunnerInstalledCardCostQuote(
    input,
    action,
  );
  if (
    runnerInstalledCost?.complete &&
    extras.length === 1 &&
    extras[0] === "trashInstalledCardId"
  ) {
    return {
      liquidCreditCost: runnerInstalledCost.normalCreditsSpent,
      boundaryKind: "private_observation",
      handCapacityDelta:
        runnerInstalledCost.after.own.maxHandSize -
        runnerInstalledCost.before.own.maxHandSize,
    };
  }
  const installedCardCost = corpInstalledCardCostQuote(action);
  if (
    installedCardCost &&
    input.side === "corp" &&
    installedCardCost.stateVersion === input.playerView.stateVersion &&
    installedCardCost.handLimitAfter !== null &&
    extras.length === 1 &&
    extras[0] === "trashInstalledCardId"
  ) {
    return {
      liquidCreditCost: quoted.creditCost,
      boundaryKind: "engine_continuation",
      handCapacityDelta:
        installedCardCost.handLimitAfter - installedCardCost.handLimitBefore,
    };
  }
  const overloadAdvancementCost = currentOverloadAdvancementPlacementCost(
    input,
    action,
  );
  if (
    overloadAdvancementCost !== undefined &&
    extras.length === 1 &&
    extras[0] === "maintenanceSourceCardId"
  )
    return {
      liquidCreditCost: overloadAdvancementCost,
      boundaryKind: "engine_continuation",
    };
  const maintenanceRepair = currentMaintenanceRepairEffectFacts(input, action);
  if (postPassCounters && extras.length === 0 && quoted.clickCost === 0) {
    if (!postPassCounters.quote.complete) return undefined;
    return {
      liquidCreditCost: postPassCounters.quote.payment.normalCreditsSpent,
      boundaryKind: "engine_continuation",
    };
  }
  const postPassDerez = currentContinuingPostPassDerezFacts(input, action);
  if (
    postPassDerez &&
    (postPassDerez.sourceTrashed
      ? extras.length === 0
      : extras.length === 1 && extras[0] === "maintenanceSourceCardId") &&
    quoted.clickCost === 0 &&
    postPassDerez.quote.complete &&
    postPassDerez.quote.outcomes[0]?.complete
  )
    return {
      liquidCreditCost: postPassDerez.creditCost,
      handCapacityDelta:
        postPassDerez.quote.outcomes[0].after.own.maxHandSize -
        input.playerView.own.maxHandSize,
      boundaryKind: "engine_continuation",
    };
  if (
    maintenanceRepair &&
    (maintenanceRepair.sourceEntersMaintenance
      ? extras.length === 1 && extras[0] === "maintenanceSourceCardId"
      : extras.length === 0)
  )
    return {
      liquidCreditCost: maintenanceRepair.cost.credits,
      boundaryKind:
        maintenanceRepair.drawCount > 0
          ? "private_observation"
          : "engine_continuation",
    };
  if (handArchive && extras.length === 0)
    return {
      liquidCreditCost: handArchive.cost.credits,
      boundaryKind: "engine_continuation",
    };
  const prevention = boundMaintenancePreventionOption(
    input,
    action,
    archiveOptions,
  );
  if (prevention && extras.length === 0)
    return {
      liquidCreditCost: prevention.poolCreditCost,
      boundaryKind:
        prevention.drawAmount > 0
          ? "private_observation"
          : "engine_continuation",
    };
  if (iceReserve?.action.actionId === action.actionId && extras.length === 0)
    return {
      liquidCreditCost: iceReserve.paidCredits,
      boundaryKind: "engine_continuation",
    };
  if (rescue?.action.actionId === action.actionId && extras.length === 0)
    return {
      liquidCreditCost: rescue.paidCredits,
      boundaryKind: "engine_continuation",
    };
  if (handChoicePrice && extras.length === 0)
    return {
      liquidCreditCost: handChoicePrice.credits,
      boundaryKind: "engine_continuation",
    };
  if (
    input.side === "corp" &&
    action.type === "repair_card" &&
    extras.length === 0
  ) {
    const q = currentIncomeRepairQuote(input, action);
    if (q)
      return {
        liquidCreditCost: q.currentCost.credits,
        boundaryKind: "engine_continuation",
      };
    const ice = validateIceMaintenanceRepairQuote(action);
    if (
      ice?.complete &&
      ice.stateVersion === input.playerView.stateVersion &&
      ice.creditsBeforeRepair === input.playerView.own.credits &&
      ice.actionsBeforeRepair === input.playerView.own.clicks &&
      ice.currentCost.clicks === quoted.clickCost &&
      ice.currentCost.credits === quoted.creditCost
    )
      return {
        liquidCreditCost: ice.currentCost.credits,
        boundaryKind: "engine_continuation",
      };
  }

  if (encounterStrength && extras.length === 0 && quoted.clickCost === 0)
    return {
      liquidCreditCost: encounterStrength.creditCost,
      boundaryKind: "engine_continuation",
      knownZoneMoves: [
        {
          instanceId: encounterStrength.sourceCardInstanceId,
          fromZoneId: "own_rig",
          toZoneId: "projected_committed",
        },
      ],
    };

  if (
    territorySearchFacts(input, action) &&
    quoted.clickCost === 1 &&
    quoted.creditCost === 0 &&
    extras.length === 0
  )
    return { liquidCreditCost: 0, boundaryKind: "private_observation" };
  if (action.payload?.runnerDiscardHardwareSalvage === true) {
    const q = runnerHardwareSalvageFacts(input, action);
    if (
      q &&
      extras.length === 0 &&
      quoted.creditCost === 0 &&
      quoted.clickCost === 1
    )
      return {
        liquidCreditCost: 0,
        runnerCreditGain: q.credits,
        boundaryKind: "engine_continuation",
        knownZoneMoves: [
          {
            instanceId: q.card.instanceId,
            fromZoneId: "own_hand",
            toZoneId: "projected_committed",
          },
        ],
      };
    return undefined;
  }
  if (action.payload?.runnerCoreDamageRepair === true) {
    const q = coreDamageRepairFacts(input, action);
    if (
      q &&
      extras.length === 0 &&
      quoted.creditCost === q.spec.cost.credits &&
      quoted.clickCost === q.spec.cost.clicks
    )
      return {
        liquidCreditCost: q.spec.cost.credits,
        boundaryKind: "engine_continuation",
        handCapacityDelta: 1,
      };
    return undefined;
  }
  if (action.payload?.runnerDiscardPriceInspection === true) {
    const facts = discardPriceHqInspectionFacts(input, action);
    if (
      facts &&
      quoted.clickCost === 1 &&
      quoted.creditCost === 0 &&
      extras.length === 0
    )
      return {
        liquidCreditCost: 0,
        boundaryKind: "engine_continuation",
        knownZoneMoves: [
          {
            instanceId: facts.discard.instanceId,
            fromZoneId: "own_hand",
            toZoneId: "projected_committed",
          },
        ],
      };
    return undefined;
  }
  if (input.side === "runner" && action.runnerProgramSwapQuote !== undefined) {
    const verified = currentRunnerProgramSwapFacts(input, action);
    if (verified?.reinstall)
      return extras.length === 1 &&
        extras[0] === "returnProgramToGripCardId" &&
        quoted.clickCost === 1 &&
        quoted.creditCost === 0
        ? {
            liquidCreditCost: 0,
            boundaryKind: "engine_continuation",
            // Only the played card is committed. Departure prevention, installation
            // triggers and the tag must be read from the next real Engine state.
            knownZoneMoves: [
              {
                instanceId: verified.source.instanceId,
                fromZoneId: "own_hand",
                toZoneId: "projected_committed",
              },
            ],
          }
        : undefined;
    const f = currentRunnerProgramSwapInstallProjection(input, action);
    if (
      f &&
      extras.length === 1 &&
      extras[0] === "returnProgramToGripCardId" &&
      quoted.clickCost === 1 &&
      action.payload?.runnerProgramTrashBeforeInstall !== true &&
      (quoted.hostedCreditCost ?? 0) === 0
    )
      return {
        liquidCreditCost: quoted.creditCost,
        boundaryKind: "engine_continuation",
        knownZoneMoves: [
          ...(action.type === "play_event"
            ? [
                {
                  instanceId: f.source.instanceId,
                  fromZoneId: "own_hand",
                  toZoneId: "projected_committed",
                },
              ]
            : []),
          {
            instanceId: f.target.instanceId,
            fromZoneId: "own_hand",
            toZoneId: "projected_committed",
          },
          {
            instanceId: f.returned.instanceId,
            fromZoneId: "own_rig",
            toZoneId: "own_hand",
          },
        ],
      };
    return undefined;
  }
  if (
    input.side === "runner" &&
    action.type === "break_subroutine" &&
    extras.length === 1 &&
    extras[0] === "maintenanceSourceCardId" &&
    quoted.clickCost === 0
  ) {
    const fact = currentMaintenanceBreakFacts(input, action);
    if (fact)
      return {
        liquidCreditCost: expectedCreditCost,
        boundaryKind: "engine_continuation",
      };
    return undefined;
  }
  if (
    input.side === "runner" &&
    action.type === "repair_card" &&
    extras.length === 0
  ) {
    const central = currentCentralMultiaccessRepairFacts(input, action);
    if (central)
      return {
        liquidCreditCost: central.cost.credits,
        boundaryKind: "engine_continuation",
      };
    const derez = currentPostBreakDerezRepairFacts(input, action);
    if (derez)
      return {
        liquidCreditCost: derez.cost.credits,
        boundaryKind: "engine_continuation",
      };
    const information = currentRunnerInformationRepairFacts(input, action);
    if (information)
      return {
        liquidCreditCost: information.cost.credits,
        boundaryKind: "engine_continuation",
      };
    const breaker = currentRunnerBreakerRepairFacts(input, action);
    if (breaker)
      return {
        liquidCreditCost: breaker.cost.credits,
        boundaryKind: "engine_continuation",
      };
    const q = currentRunnerHandRepairFacts(input, action);
    if (q)
      return {
        liquidCreditCost: q.cost.credits,
        boundaryKind: "engine_continuation",
        handCapacityDelta: q.handLimitAfter - q.handLimitBefore,
      };
  }
  if (
    input.side === "corp" &&
    action.corpIceRezPaymentQuote !== undefined &&
    (extras.length === 0 ||
      (extras.length === 2 &&
        extras.includes("maintenanceSourceCardId") &&
        extras.includes("derezCardId")))
  ) {
    const payment = currentDefenseIceRezPayment(input, action);
    if (
      payment &&
      (extras.length === 0 || payment.quote.derezDiscount !== undefined)
    )
      return {
        liquidCreditCost:
          action.type === "play_operation"
            ? actionCreditCost(action)
            : payment.quote.sources.length > 0
              ? 0
              : payment.regularCredits,
        boundaryKind: "engine_continuation",
      };
  }
  if (
    input.side === "corp" &&
    action.type === "resolve_choice" &&
    isChoiceSourceOf(
      input.playerView.pendingChoice?.source,
      "card_implementation.score_install_hq_ice_on_distinct_forts",
    ) &&
    extras.length === 0
  ) {
    const selection = currentScoredIceInstallSelection(input);
    if (selection)
      return {
        liquidCreditCost: selection.kind === "install" ? selection.credits : 0,
        boundaryKind: "engine_continuation",
      };
    return undefined;
  }
  if (
    input.side === "corp" &&
    action.type === "resolve_choice" &&
    input.playerView.pendingChoice?.corpIceRezPayment !== undefined &&
    extras.length === 0
  ) {
    const payment = currentDefenseIceRezPaymentChoice(input);
    if (payment)
      return {
        liquidCreditCost: payment.regularCredits,
        boundaryKind: "engine_continuation",
      };
  }
  if (
    input.side === "runner" &&
    action.type === "install_card" &&
    extras.length === 1 &&
    extras[0] === "maintenanceSourceCardId" &&
    quoted.clickCost === 0 &&
    action.payload?.runnerProgramTrashBeforeInstall !== true
  ) {
    const facts = currentPreEncounterInstallFacts(input, action);
    if (facts?.quote.complete && facts.handCapacityDelta !== undefined)
      return {
        liquidCreditCost: Math.max(
          0,
          input.playerView.own.credits - facts.quote.after.own.credits,
        ),
        boundaryKind: "engine_continuation",
        handInstall: {
          cardInstanceId: facts.target.instanceId,
          handCapacityDelta: facts.handCapacityDelta,
        },
      };
    return undefined;
  }
  if (input.side === "runner" && action.runnerPrepaidRunQuote !== undefined) {
    const q = currentRunnerPrepaidRunQuote(input, action);
    if (
      q &&
      !input.playerView.run &&
      input.playerView.timingPoint === "runner_action.main" &&
      (q.stage === "activation"
        ? extras.length === 1 && extras[0] === "maintenanceSourceCardId"
        : extras.length === 0) &&
      (quoted.agendaPointCost ?? 0) === 0 &&
      quoted.clickCost === q.activationCost.clicks &&
      quoted.creditCost === q.activationCost.credits
    )
      return {
        liquidCreditCost: Math.max(
          quoted.creditCost,
          q.creditsBeforeActivation - q.guaranteedNormalCreditsAfterStart,
        ),
        boundaryKind: "engine_continuation",
      };
    return undefined;
  }

  if (
    input.side === "corp" &&
    action.corpMaintenancePreparationQuote !== undefined
  ) {
    const q = validateMaintenancePreparationQuote(action);
    if (
      q?.currentCost &&
      q.currentReceiverIds !== null &&
      !input.playerView.run &&
      q.stateVersion === input.playerView.stateVersion &&
      q.currentCost.clicks === quoted.clickCost &&
      q.currentCost.credits === quoted.creditCost &&
      extras.length === 0
    )
      return {
        liquidCreditCost: quoted.creditCost,
        boundaryKind: "engine_continuation",
      };
    return undefined;
  }
  if (
    action.payload?.fortRunWindowAbility ===
      "move_rezzed_ice_from_other_fort_to_innermost" &&
    extras.length === 1 &&
    extras[0] === "maintenanceSourceCardId"
  ) {
    const q = validatePostPassIceMoveQuote(input, action);
    if (q && quoted.clickCost === 0 && q.creditCost === quoted.creditCost)
      return {
        liquidCreditCost: q.creditCost,
        boundaryKind: "engine_continuation",
      };
    return undefined;
  }
  if (
    input.side === "corp" &&
    action.type === "enter_maintenance" &&
    extras.length === 1 &&
    extras[0] === "maintenanceSourceCardId"
  ) {
    const q = validateMaintenanceAccessQuote(action);
    if (
      q?.complete &&
      q.runId === input.playerView.run?.runId &&
      q.targetCardInstanceId ===
        input.playerView.run?.accessedCard?.instanceId &&
      quoted.clickCost === 0 &&
      quoted.creditCost === 0
    )
      return { liquidCreditCost: 0, boundaryKind: "engine_continuation" };
    return undefined;
  }

  if (
    (tagPayment || eventPayment) &&
    extras.length === 0 &&
    action.timingPoint === input.playerView.timingPoint
  ) {
    const restrictedCredits = visibleCurrentRestrictedCredits(
      input,
      tagPayment ? "remove_tags" : "play_events",
    );
    if (restrictedCredits > 0)
      return {
        liquidCreditCost: Math.max(0, quoted.creditCost - restrictedCredits),
        boundaryKind: "engine_continuation",
      };
  }
  const payload = action.payload;
  if (!payload) return undefined;
  if (
    breakerPayment &&
    extras.length === 0 &&
    quoted.clickCost === 0 &&
    action.timingPoint === input.playerView.timingPoint &&
    payload.breakerId === action.source &&
    typeof payload.iceId === "string" &&
    payload.iceId === input.playerView.run?.encounteredIce?.instanceId &&
    payload.runnerCostPenaltySupportOpeningCreditAmount === quoted.creditCost &&
    payload.runnerCostPenaltySupportContinuation !== true
  ) {
    return { liquidCreditCost: 0, boundaryKind: "engine_continuation" };
  }
  if (
    programInstallPayment &&
    extras.length === 0 &&
    (quoted.agendaPointCost ?? 0) === 0 &&
    quoted.clickCost === 1 &&
    action.timingPoint === input.playerView.timingPoint &&
    payload.cardId === action.source &&
    payload.runnerProgramTrashBeforeInstall !== true &&
    payload.runnerCostPenaltySupportOpeningCreditAmount === quoted.creditCost &&
    payload.runnerCostPenaltySupportContinuation !== true
  ) {
    return { liquidCreditCost: 0, boundaryKind: "engine_continuation" };
  }
  if (
    runPayment &&
    extras.length === 0 &&
    payload.fortRunWindowAbility ===
      "runner_pay_or_end_run_after_passing_ice_on_this_fort" &&
    payload.decision === "pay" &&
    payload.paymentAmount === quoted.creditCost
  ) {
    const runOnlyCredits = visibleRunnerRunOnlyCredits(input.playerView.run);
    if (runOnlyCredits > 0)
      return {
        liquidCreditCost: Math.max(0, quoted.creditCost - runOnlyCredits),
        boundaryKind: "engine_continuation",
      };
  }

  const encounterIce = input.playerView.run?.encounteredIce;
  const encounterQuote = encounterIce?.effectiveRunQuote;
  if (
    runPayment &&
    action.timingPoint === "run.encounter_ice" &&
    input.playerView.timingPoint === action.timingPoint &&
    input.playerView.run?.phase === "encounter_ice" &&
    encounterIce?.known === true &&
    encounterIce.definitionId !== undefined &&
    encounterQuote?.iceInstanceId === encounterIce.instanceId &&
    encounterQuote.iceDefinitionId === encounterIce.definitionId &&
    payload.sourceDefinitionId === encounterIce.definitionId &&
    payload.payOrEndRunSubroutinePayment === quoted.creditCost &&
    quoted.clickCost === 0 &&
    (quoted.agendaPointCost ?? 0) === 0 &&
    extras.length === 0 &&
    !action.choiceRequirements?.length
  ) {
    const runOnly = visibleRunnerRunOnlyCredits(input.playerView.run);
    // Keep the full native amount on the action. Only a proven current
    // encounter payment may project the part paid from ordinary credits.
    const facts = runOnly > 0 ? currentPayOrEndRunEncounterFacts(input, action) : undefined;
    const cashCost = Math.max(0, quoted.creditCost - runOnly);
    if (
      runOnly > 0 &&
      facts?.currentCost === quoted.creditCost &&
      facts.encounterCost === facts.currentCost &&
      !facts.hasLaterHardEndRun &&
      cashCost <= input.playerView.own.credits
    ) {
      return {
        liquidCreditCost: cashCost,
        boundaryKind: "engine_continuation",
      };
    }
  }

  const damage = quoted.selfDamage?.[0];
  if (
    input.side === "runner" &&
    action.type === "play_event" &&
    damage &&
    isNonNegativeInteger(payload.damageAmount) &&
    damage.amount === payload.damageAmount &&
    damage.type === payload.damageType &&
    cost.selfDamage?.length === 1 &&
    cost.selfDamage[0]?.type === damage.type &&
    cost.selfDamage[0]?.amount === damage.amount &&
    (payload.xValue === undefined ||
      (payload.xValue === damage.amount && cost.xValue === payload.xValue)) &&
    extras.every((field) =>
      [
        "damageType",
        "damageAmount",
        "xValue",
        "preventableDamage",
        "unpreventableDamage",
      ].includes(field),
    )
  ) {
    if (options.terminalWin) {
      const proof = currentPublicityProof(input, candidate);
      if (!proof) return undefined;
      return {
        liquidCreditCost: proof.credits,
        boundaryKind: "private_observation",
        selfDamageOutcome: {
          handCountDelta: proof.handCountDelta,
          handCapacityDelta: proof.handCapacityDelta,
          forgetHandIdentities: true,
        },
      };
    }
    const selfDamageOutcome = currentSelfDamageOutcome(
      input,
      candidate,
      action,
    );
    if (!selfDamageOutcome) return undefined;
    return {
      liquidCreditCost: selfDamageOutcome.liquidCreditCost ?? quoted.creditCost,
      boundaryKind: "private_observation",
      selfDamageOutcome,
    };
  }

  const capacity = candidate.actionCapacityProjection;
  const sourceCounterType = payload.cardImplementationSourceCounterType;
  const sourceCounterCost = payload.cardImplementationSourceCounterCost;
  const currentScoredCounterConversion =
    input.side === "corp" &&
    action.type === "trigger_ability" &&
    capacity?.kind === "immediate_unrestricted_gain" &&
    capacity.reliability === "guaranteed" &&
    typeof sourceCounterType === "string" &&
    isNonNegativeInteger(sourceCounterCost) &&
    input.playerView.own.scoreArea.some(
      (card) =>
        card.instanceId === action.source &&
        Object.entries(card.counters ?? {}).some(
          ([key, amount]) =>
            key === sourceCounterType && amount >= sourceCounterCost,
        ),
    );
  if (
    (currentScoredCounterConversion ||
      (action.type === "activated_card_ability" &&
        typeof payload.cardImplementationAbilityId === "number")) &&
    typeof payload.cardImplementationSourceCounterType === "string" &&
    payload.cardImplementationSourceCounterType.length > 0 &&
    isNonNegativeInteger(payload.cardImplementationSourceCounterCost) &&
    payload.cardImplementationSourceCounterCost > 0 &&
    candidate.sourceCardInstanceId === action.source &&
    extras.every((field) =>
      [
        "cardImplementationSourceCounterType",
        "cardImplementationSourceCounterCost",
      ].includes(field),
    )
  ) {
    return {
      liquidCreditCost: quoted.creditCost,
      boundaryKind: "projection_not_supported",
    };
  }

  if (
    action.type === "rez_ice" &&
    (payload.variableRezKind === "x_strength" ||
      payload.variableRezKind === "x_counters" ||
      payload.variableRezKind === "paid_end_the_run_subroutines") &&
    isNonNegativeInteger(payload.variableRezValue) &&
    isNonNegativeInteger(payload.variableRezAdditionalCost) &&
    payload.variableRezAdditionalCost <= quoted.creditCost &&
    (payload.variableRezCap === undefined ||
      (isNonNegativeInteger(payload.variableRezCap) &&
        payload.variableRezValue <= payload.variableRezCap)) &&
    extras.every((field) =>
      [
        "variableRezKind",
        "variableRezValue",
        "variableRezAdditionalCost",
        "variableRezCap",
      ].includes(field),
    )
  ) {
    return {
      liquidCreditCost: quoted.creditCost,
      boundaryKind: "projection_not_supported",
    };
  }
  if (options.requiresObservedState && extras.length === 0)
    return {
      liquidCreditCost: quoted.creditCost,
      boundaryKind: "projected_plan_discovery_required",
    };
  return undefined;
}

function visibleCurrentRestrictedCredits(
  input: AiDecisionInput,
  use: "remove_tags" | "play_events",
): number {
  let total = 0;
  const sources = new Set<string>();
  for (const card of input.playerView.own.rig ?? []) {
    if (card.known === false || card.rezzed !== true) continue;
    for (const display of card.counterDisplays ?? []) {
      if (
        display.creditPool?.kind !== "restricted_credit" ||
        !display.creditPool.uses?.includes(use)
      )
        continue;
      const key = `${card.instanceId}:${display.counterType}`;
      if (
        sources.has(key) ||
        !isNonNegativeInteger(display.amount) ||
        !Number.isSafeInteger(total + display.amount)
      )
        throw new TurnProjectionError(
          use === "remove_tags"
            ? "invalid_restricted_tag_credit_pool"
            : "invalid_restricted_event_credit_pool",
          [key],
        );
      sources.add(key);
      total += display.amount;
    }
  }
  return total;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export type ProjectedDecisionFrame = {
  schemaVersion: typeof PROJECTED_DECISION_FRAME_SCHEMA_VERSION;
  side: Side;
  rulesContext: PlanningRulesContext;
  stateIdentity: PlanningStateIdentity;
  turnKey: string;
  timingPointClass: string;
  actionCapacityLedger: {
    unrestricted: ProjectionValueRange;
    restrictedTokens: ProjectedRestrictedActionToken[];
  };
  ownCredits: ProjectionValueRange;
  corpCreditGainDebt?: number;
  /** Included in ownCredits. Only tracked for an active Corp payment deadline. */
  installRezOnlyCredits?: number;
  ownAgendaPoints: ProjectionValueRange;
  ownHand: {
    count: ProjectionValueRange;
    capacity: number;
    knownInstanceIds: string[];
    dispositions: Array<{
      instanceId: string;
      disposition: ProjectedHandDisposition;
    }>;
  };
  ownKnownZones: ProjectedKnownZoneState[];
  ownKnownBoard: ProjectedKnownBoardCard[];
  usageLedger: string[];
  publicEventFacts: string[];
  visibleOpponentBoard: string[];
  serverPostures: Array<{
    serverId: string;
    ownIceCount: number;
    ownRootCount: number;
    visibleOpponentCardCount: number;
  }>;
  resourceLedger: {
    reservations: ProjectedResourceReservation[];
  };
  portfolioForecasts: ProjectedPlanProgress[];
  projectedCleanup: {
    requiredDiscardRange: ProjectionValueRange;
    dispositionCoverageComplete: boolean;
    unclassifiedInstanceIds: string[];
    discardCandidateInstanceIds: string[];
  };
  pendingBoundary?: BoundaryActionAssessment;
  uncertainty: ProjectionUncertainty[];
  projectedFrameKey: string;
};

export type TurnProjectionDelta = {
  schemaVersion: typeof TURN_PROJECTION_DELTA_SCHEMA_VERSION;
  deltaId: string;
  expectedBaseFrameKey: string;
  certification:
    | "legal_action_semantics"
    | "engine_quote"
    | "plan_module_exact";
  actionCapacityDelta: ProjectionValueRange;
  /** A closed action phase leaves no usable clicks, even during mandatory discard. */
  closesRunnerActions?: true;
  restrictedActionCapacityAdds?: ProjectedRestrictedActionToken[];
  restrictedActionCapacityConsumes?: Array<{
    tokenId: string;
    amount: number;
  }>;
  creditDelta: ProjectionValueRange;
  corpCreditGainDebtPaid?: number;
  installRezCreditsSpent?: number;
  /** Omitted when the certified step leaves agenda points unchanged. */
  agendaPointDelta?: ProjectionValueRange;
  handCountDelta: ProjectionValueRange;
  handCapacityDelta?: number;
  forgetHandIdentities?: true;
  knownZoneMoves: Array<{
    instanceId: string;
    fromZoneId: string;
    toZoneId: string;
  }>;
  boardUpdates: Array<{
    instanceId: string;
    zoneId: string;
    serverId?: string;
    advancementDelta?: number;
  }>;
  removedServerIds?: string[];
  usageAdds: string[];
  publicEventFactAdds: string[];
  reservations: ProjectedResourceReservation[];
  portfolioProgress: ProjectedPlanProgress[];
  boundary?: BoundaryActionAssessment;
  uncertainty: ProjectionUncertainty[];
};

export class TurnProjectionError extends Error {
  constructor(
    readonly code: string,
    readonly issues: string[],
  ) {
    super(`${code}:${[...new Set(issues)].sort().join(",")}`);
    this.name = "TurnProjectionError";
  }
}

export function buildProjectedDecisionFrame(params: {
  input: AiDecisionInput;
  rulesContext: PlanningRulesContext;
  stateIdentity: PlanningStateIdentity;
  turnKey: string;
  handDispositions?: ReadonlyMap<string, ProjectedHandDisposition>;
  reservations?: readonly ProjectedResourceReservation[];
  portfolioForecasts?: readonly ProjectedPlanProgress[];
}): ProjectedDecisionFrame {
  if (params.input.side !== params.input.playerView.side) {
    throw new TurnProjectionError("invalid_projection_input", [
      "input_side_mismatch",
    ]);
  }
  if (
    params.stateIdentity.stateVersion !== params.input.playerView.stateVersion
  ) {
    throw new TurnProjectionError("invalid_projection_input", [
      "state_version_mismatch",
    ]);
  }
  const ownHandCards = params.input.playerView.own.gripOrHq;
  const knownInstanceIds = ownHandCards.map((card) => card.instanceId).sort();
  const dispositions = knownInstanceIds.map((instanceId) => ({
    instanceId,
    disposition:
      params.handDispositions?.get(instanceId) ?? "assessment_unknown",
  }));
  const ownKnownZones = projectedKnownZones(params.input);
  const ownKnownBoard = projectedOwnBoard(params.input);
  const visibleOpponentBoard = projectedVisibleOpponentBoard(params.input);
  const frameWithoutKey: Omit<ProjectedDecisionFrame, "projectedFrameKey"> = {
    schemaVersion: PROJECTED_DECISION_FRAME_SCHEMA_VERSION,
    side: params.input.side,
    rulesContext: structuredClone(params.rulesContext),
    stateIdentity: structuredClone(params.stateIdentity),
    turnKey: params.turnKey,
    timingPointClass: params.input.playerView.timingPoint,
    actionCapacityLedger: {
      unrestricted: exactRange(params.input.playerView.own.clicks),
      restrictedTokens: [],
    },
    ownCredits: exactRange(params.input.playerView.own.credits),
    ...(params.input.side === "corp" &&
    params.input.playerView.own.corpEndTurnCreditObligation &&
    params.input.playerView.own.installRezOnlyCredits
      ? { installRezOnlyCredits: params.input.playerView.own.installRezOnlyCredits }
      : {}),
    ...(params.input.playerView.own.corpCreditGainDebt !== undefined
      ? { corpCreditGainDebt: params.input.playerView.own.corpCreditGainDebt }
      : {}),
    ownAgendaPoints: exactRange(params.input.playerView.own.agendaPoints),
    ownHand: {
      count: exactRange(ownHandCards.length),
      capacity: params.input.playerView.own.maxHandSize,
      knownInstanceIds,
      dispositions,
    },
    ownKnownZones,
    ownKnownBoard,
    usageLedger: [],
    publicEventFacts: params.input.eventTail.map(
      (event) => `${event.eventId}:${event.type}:${event.stateVersionAfter}`,
    ),
    visibleOpponentBoard,
    serverPostures: params.input.playerView.servers
      .map((server) => ({
        serverId: server.id,
        ownIceCount: server.ice.filter(
          (card) => card.owner === params.input.side,
        ).length,
        ownRootCount: server.root.filter(
          (card) => card.owner === params.input.side,
        ).length,
        visibleOpponentCardCount: [...server.ice, ...server.root].filter(
          (card) => card.owner !== params.input.side && card.known,
        ).length,
      }))
      .sort((left, right) => left.serverId.localeCompare(right.serverId)),
    resourceLedger: {
      reservations: sortedReservations(params.reservations ?? []),
    },
    portfolioForecasts: [...(params.portfolioForecasts ?? [])].sort(
      (left, right) => left.planInstanceId.localeCompare(right.planInstanceId),
    ),
    projectedCleanup: cleanupProjection(
      exactRange(ownHandCards.length),
      params.input.playerView.own.maxHandSize,
      dispositions,
    ),
    uncertainty: [],
  };
  return withProjectedFrameKey(frameWithoutKey);
}

export function closesRunnerActionPhase(
  candidate: ActionSemanticCandidate,
  projection?: BoundCurrentStepProjection,
): boolean {
  return projection?.closesRunnerActions === true ||
    (candidate.actorSide === "runner" && isStandardEndTurnCandidate(candidate));
}

export function certifiedTurnProjectionDeltaFromCandidate(params: {
  frame: ProjectedDecisionFrame;
  candidate: ActionSemanticCandidate;
  boundary?: BoundaryActionAssessment;
  currentStepProjection?: BoundCurrentStepProjection | undefined;
}): TurnProjectionDelta {
  const candidate = params.candidate;
  if (
    candidate.stateVersion !== params.frame.stateIdentity.stateVersion ||
    candidate.primaryProjectionStatus === "hidden_info_blocked" ||
    candidate.primaryProjectionStatus === "schema_gap" ||
    candidate.primaryProjectionStatus === "blocked"
  ) {
    throw new TurnProjectionError("candidate_not_projectable", [
      "candidate_not_current_or_side_safe",
    ]);
  }
  const selfDamage = params.currentStepProjection?.selfDamageOutcome;
  if ((candidate.costProfile.selfDamage?.length ?? 0) > 0 && !selfDamage) {
    throw new TurnProjectionError("candidate_not_projectable", [
      "self_damage_outcome_not_bound",
    ]);
  }
  const capacity = candidate.actionCapacityProjection;
  const actionCapacityDelta =
    capacity?.reliability === "guaranteed" &&
    capacity.timing === "immediate" &&
    Number.isSafeInteger(capacity.netCurrentTurnActionDelta)
      ? exactRange(capacity.netCurrentTurnActionDelta)
      : candidate.costProfile.costKnownStatus === "known" &&
          Number.isSafeInteger(candidate.costProfile.clickCost)
        ? exactRange(-(candidate.costProfile.clickCost ?? 0))
        : range(0, 0);
  const exactEconomy = economyProjectionIsExact(candidate);
  const debt = params.frame.corpCreditGainDebt ?? 0;
  const debtPaid =
    params.currentStepProjection?.corpStandardCreditGain !== undefined
      ? settleCorpCreditGainDebt(
          params.currentStepProjection.corpStandardCreditGain,
          debt,
        ).intercepted
      : exactEconomy &&
          (!params.currentStepProjection ||
            params.currentStepProjection.liquidCreditCost ===
              candidate.costProfile.creditCost)
        ? settleCorpCreditGainDebt(
            candidate.economyProjection.corpStandardCreditGain ?? 0,
            debt,
          ).intercepted
        : 0;
  return {
    schemaVersion: TURN_PROJECTION_DELTA_SCHEMA_VERSION,
    deltaId: `candidate:${candidate.actionId}`,
    expectedBaseFrameKey: params.frame.projectedFrameKey,
    certification: "legal_action_semantics",
    actionCapacityDelta,
    ...(closesRunnerActionPhase(candidate, params.currentStepProjection)
      ? { closesRunnerActions: true as const }
      : {}),
    creditDelta:
      params.currentStepProjection?.encounterEntryCreditDelta ??
      exactRange(exactCreditDelta(candidate, params.currentStepProjection, debt)),
    ...(debtPaid > 0 ? { corpCreditGainDebtPaid: debtPaid } : {}),
    ...installRezPayment(params.frame, candidate, params.currentStepProjection),
    ...(candidate.costProfile.additionalCosts.includes("agendaPointCost")
      ? { agendaPointDelta: exactRange(-exactAgendaPointCost(candidate)) }
      : {}),
    handCountDelta:
      params.currentStepProjection?.randomBreakHandDelta ??
      exactRange(
        params.currentStepProjection?.handCountDelta ??
          (params.currentStepProjection?.handInstall
            ? -1
            : selfDamage?.handCountDelta) ??
          exactImmediateHandDelta(candidate) ??
          0,
      ),
    ...(params.currentStepProjection?.randomBreakHandDelta
      ? { forgetHandIdentities: true }
      : {}),
    ...(selfDamage
      ? {
          handCapacityDelta: selfDamage.handCapacityDelta,
          forgetHandIdentities: selfDamage.forgetHandIdentities,
        }
      : {}),
    ...(params.currentStepProjection?.handInstall
      ? {
          handCapacityDelta:
            params.currentStepProjection.handInstall.handCapacityDelta,
        }
      : {}),
    ...(params.currentStepProjection?.handCapacityDelta !== undefined
      ? { handCapacityDelta: params.currentStepProjection.handCapacityDelta }
      : {}),
    knownZoneMoves:
      params.currentStepProjection?.knownZoneMoves ??
      (params.currentStepProjection?.handInstall
        ? [
            {
              instanceId:
                params.currentStepProjection.handInstall.cardInstanceId,
              fromZoneId: "own_hand",
              toZoneId: "projected_committed",
            },
          ]
        : []),
    boardUpdates: [],
    usageAdds: [],
    publicEventFactAdds: [],
    reservations: [],
    portfolioProgress: [],
    ...(params.boundary ? { boundary: structuredClone(params.boundary) } : {}),
    uncertainty: [
      ...(!exactEconomy && candidate.economyProjection
        ? [{ code: "economy_projection_not_exact" }]
        : []),
    ],
  };
}

// A native Corp install/rez uses the temporary pool first. The ordinary
// credit delta already debits the total, so only change its composition.
export function installRezPayment(
  frame: ProjectedDecisionFrame,
  candidate: ActionSemanticCandidate,
  projection?: BoundCurrentStepProjection,
) {
  if (!frame.installRezOnlyCredits ||
      (candidate.actionType !== "install_card" && candidate.actionType !== "rez_card"))
    return undefined;
  const cost = projection?.liquidCreditCost ?? candidate.costProfile.creditCost;
  return cost ? { installRezCreditsSpent: Math.min(frame.installRezOnlyCredits, cost) } : undefined;
}

export function exactCreditDelta(
  candidate: ActionSemanticCandidate,
  currentStepProjection?: BoundCurrentStepProjection,
  corpCreditGainDebt = 0,
): number {
  if (currentStepProjection?.corpNetRezCreditGain !== undefined)
    return currentStepProjection.corpNetRezCreditGain;
  if (currentStepProjection?.runnerCreditGain !== undefined)
    return (
      currentStepProjection.runnerCreditGain -
      currentStepProjection.liquidCreditCost
    );
  if (currentStepProjection?.corpStandardCreditGain !== undefined)
    return (
      settleCorpCreditGainDebt(
        currentStepProjection.corpStandardCreditGain,
        corpCreditGainDebt,
      ).poolGain - currentStepProjection.liquidCreditCost
    );
  if (
    currentStepProjection &&
    currentStepProjection.liquidCreditCost !== candidate.costProfile.creditCost
  ) {
    return -currentStepProjection.liquidCreditCost;
  }
  if (
    economyProjectionIsExact(candidate) &&
    Number.isSafeInteger(candidate.economyProjection.netLiquidCreditGain)
  ) {
    const debtPaid = settleCorpCreditGainDebt(
      candidate.economyProjection.corpStandardCreditGain ?? 0,
      corpCreditGainDebt,
    ).intercepted;
    return (candidate.economyProjection.netLiquidCreditGain ?? 0) - debtPaid;
  }
  const cost = candidate.costProfile.creditCost;
  return isNonNegativeInteger(cost) &&
    candidate.costProfile.costKnownStatus === "known"
    ? -cost
    : 0;
}

export function economyProjectionIsExact(
  candidate: ActionSemanticCandidate,
): candidate is ActionSemanticCandidate & {
  economyProjection: NonNullable<ActionSemanticCandidate["economyProjection"]>;
} {
  const economy = candidate.economyProjection;
  return (
    economy?.kind === "immediate_liquid" &&
    economy.timing === "immediate" &&
    economy.creditRestriction === "general" &&
    economy.reliability === "guaranteed" &&
    ((economy.source === "legal_action_payload" &&
      economy.confidence === "high") ||
      (economy.source === "basic_action_contract" &&
        economy.confidence === "medium" &&
        candidate.actionType === "gain_credit" &&
        candidate.semanticActionType === "economy.gain_credit"))
  );
}

export function applyCertifiedTurnProjectionDelta(
  frame: ProjectedDecisionFrame,
  delta: TurnProjectionDelta,
): ProjectedDecisionFrame {
  const issues = validateProjectionDelta(frame, delta);
  if (issues.length > 0) {
    throw new TurnProjectionError("invalid_projection_delta", issues);
  }
  const zones = new Map(
    frame.ownKnownZones.map((zone) => [zone.zoneId, [...zone.instanceIds]]),
  );
  for (const move of delta.knownZoneMoves) {
    zones.set(
      move.fromZoneId,
      (zones.get(move.fromZoneId) ?? []).filter(
        (instanceId) => instanceId !== move.instanceId,
      ),
    );
    zones.set(move.toZoneId, [
      ...new Set([...(zones.get(move.toZoneId) ?? []), move.instanceId]),
    ]);
  }
  const board = new Map(
    frame.ownKnownBoard.map((card) => [card.instanceId, structuredClone(card)]),
  );
  for (const update of delta.boardUpdates) {
    const current = board.get(update.instanceId);
    board.set(update.instanceId, {
      instanceId: update.instanceId,
      zoneId: update.zoneId,
      ...(update.serverId ? { serverId: update.serverId } : {}),
      advancement: Math.max(
        0,
        (current?.advancement ?? 0) + (update.advancementDelta ?? 0),
      ),
    });
  }
  const serverPostures =
    delta.boardUpdates.length || delta.removedServerIds?.length
      ? projectServerPostures(frame, zones, delta)
      : undefined;
  if (delta.forgetHandIdentities) zones.set("own_hand", []);
  const ownHandCount = addRanges(frame.ownHand.count, delta.handCountDelta);
  const ownHandCapacity =
    frame.ownHand.capacity + (delta.handCapacityDelta ?? 0);
  const dispositions = frame.ownHand.dispositions.filter((entry) =>
    zones.get("own_hand")?.includes(entry.instanceId),
  );
  const restrictedTokens = delta.closesRunnerActions
    ? []
    : applyRestrictedCapacityDelta(frame, delta);
  const nextWithoutKey: Omit<ProjectedDecisionFrame, "projectedFrameKey"> = {
    ...structuredClone(frame),
    actionCapacityLedger: {
      ...structuredClone(frame.actionCapacityLedger),
      unrestricted: delta.closesRunnerActions
        ? exactRange(0)
        : nonNegativeRange(
            addRanges(
              frame.actionCapacityLedger.unrestricted,
              delta.actionCapacityDelta,
            ),
          ),
      restrictedTokens,
    },
    ownCredits: nonNegativeRange(
      addRanges(frame.ownCredits, delta.creditDelta),
    ),
    ownAgendaPoints: delta.agendaPointDelta
      ? addRanges(frame.ownAgendaPoints, delta.agendaPointDelta)
      : structuredClone(frame.ownAgendaPoints),
    ownHand: {
      ...structuredClone(frame.ownHand),
      capacity: ownHandCapacity,
      count: nonNegativeRange(ownHandCount),
      knownInstanceIds: [...(zones.get("own_hand") ?? [])].sort(),
      dispositions,
    },
    ownKnownZones: [...zones.entries()]
      .map(([zoneId, instanceIds]) => ({
        zoneId,
        instanceIds: [...new Set(instanceIds)].sort(),
      }))
      .sort((left, right) => left.zoneId.localeCompare(right.zoneId)),
    ownKnownBoard: [...board.values()].sort((left, right) =>
      left.instanceId.localeCompare(right.instanceId),
    ),
    ...(serverPostures ? { serverPostures } : {}),
    usageLedger: sortedUnique([...frame.usageLedger, ...delta.usageAdds]),
    publicEventFacts: sortedUnique([
      ...frame.publicEventFacts,
      ...delta.publicEventFactAdds,
    ]),
    resourceLedger: {
      reservations: sortedReservations([
        ...frame.resourceLedger.reservations,
        ...delta.reservations,
      ]),
    },
    portfolioForecasts: mergedPortfolioForecasts(
      frame.portfolioForecasts,
      delta.portfolioProgress,
    ),
    projectedCleanup: cleanupProjection(
      nonNegativeRange(ownHandCount),
      ownHandCapacity,
      dispositions,
    ),
    ...(delta.boundary
      ? { pendingBoundary: structuredClone(delta.boundary) }
      : {}),
    uncertainty: [...frame.uncertainty, ...delta.uncertainty],
  };
  if (delta.installRezCreditsSpent !== undefined) {
    const remaining = (frame.installRezOnlyCredits ?? 0) - delta.installRezCreditsSpent;
    if (remaining > 0) nextWithoutKey.installRezOnlyCredits = remaining;
    else delete nextWithoutKey.installRezOnlyCredits;
  }
  if (delta.corpCreditGainDebtPaid !== undefined) {
    const debt = frame.corpCreditGainDebt ?? 0;
    if (
      !isNonNegativeInteger(delta.corpCreditGainDebtPaid) ||
      delta.corpCreditGainDebtPaid > debt
    ) {
      throw new TurnProjectionError("invalid_turn_projection_delta", [
        "credit_gain_debt_payment",
      ]);
    }
    const remaining = debt - delta.corpCreditGainDebtPaid;
    if (remaining > 0) nextWithoutKey.corpCreditGainDebt = remaining;
    else delete nextWithoutKey.corpCreditGainDebt;
  }
  delete (nextWithoutKey as Partial<ProjectedDecisionFrame>).projectedFrameKey;
  return withProjectedFrameKey(nextWithoutKey);
}

export function assessTurnObservationBoundary(params: {
  boundaryKind: TurnBoundaryKind;
  remainingActionCapacity: ProjectionValueRange;
  residualTurnValueBasis: BoundaryResidualTurnValueBasis;
  immediateOutcomeCodes: string[];
  hitProbabilityBands?: NeedHitProbabilityBand[];
  uncertainty?: ProjectionUncertainty[];
  assumptionIds?: string[];
}): BoundaryActionAssessment {
  validateRange(params.remainingActionCapacity, "remaining_action_capacity");
  const hitProbabilityBands = params.hitProbabilityBands?.map((band) => {
    if (
      !Number.isFinite(band.minimumProbability) ||
      !Number.isFinite(band.maximumProbability) ||
      band.minimumProbability < 0 ||
      band.maximumProbability > 1 ||
      band.minimumProbability > band.maximumProbability
    ) {
      throw new TurnProjectionError("invalid_boundary_assessment", [
        "invalid_need_hit_probability",
      ]);
    }
    return structuredClone(band);
  });
  const postBoundaryOptionality =
    params.residualTurnValueBasis === "remaining_capacity"
      ? {
          ...structuredClone(params.remainingActionCapacity),
          unit: "usable_actions" as const,
        }
      : params.residualTurnValueBasis === "open_need_hit_distribution"
        ? {
            minimum: Math.min(
              1,
              ...(hitProbabilityBands ?? []).map(
                (band) => band.minimumProbability,
              ),
            ),
            maximum: Math.max(
              0,
              ...(hitProbabilityBands ?? []).map(
                (band) => band.maximumProbability,
              ),
            ),
            unit: "need_hit_probability" as const,
          }
        : params.residualTurnValueBasis === "hand_quality_distribution"
          ? {
              minimum: 0,
              maximum: params.remainingActionCapacity.maximum > 0 ? 1 : 0,
              unit: "hand_quality_band" as const,
            }
          : {
              minimum: 0,
              maximum: 1,
              unit: "public_outcome_band" as const,
            };
  return {
    boundaryKind: params.boundaryKind,
    immediateOutcomeCodes: [...params.immediateOutcomeCodes],
    remainingActionCapacityAfterBoundary: structuredClone(
      params.remainingActionCapacity,
    ),
    postBoundaryOptionality,
    residualTurnValueBasis: params.residualTurnValueBasis,
    ...(hitProbabilityBands ? { hitProbabilityBands } : {}),
    uncertainty: [...(params.uncertainty ?? [])],
    assumptionIds: [...(params.assumptionIds ?? [])],
  };
}

function validateProjectionDelta(
  frame: ProjectedDecisionFrame,
  delta: TurnProjectionDelta,
): string[] {
  const issues: string[] = [];
  if (delta.schemaVersion !== TURN_PROJECTION_DELTA_SCHEMA_VERSION) {
    issues.push("delta_schema_mismatch");
  }
  if (delta.expectedBaseFrameKey !== frame.projectedFrameKey) {
    issues.push("base_frame_mismatch");
  }
  if (delta.deltaId.trim().length === 0) issues.push("blank_delta_id");
  for (const [label, value] of [
    ["action_capacity_delta", delta.actionCapacityDelta],
    ["credit_delta", delta.creditDelta],
    ["hand_delta", delta.handCountDelta],
  ] as const) {
    try {
      validateRange(value, label);
    } catch (error) {
      if (error instanceof TurnProjectionError) issues.push(...error.issues);
      else throw error;
    }
  }
  validateRestrictedCapacityDelta(frame, delta, issues);
  if (delta.installRezCreditsSpent !== undefined &&
      (!isNonNegativeInteger(delta.installRezCreditsSpent) ||
       delta.installRezCreditsSpent > (frame.installRezOnlyCredits ?? 0)))
    issues.push("invalid_install_rez_credit_payment");
  if (
    delta.handCapacityDelta !== undefined &&
    (!Number.isSafeInteger(delta.handCapacityDelta) ||
      frame.ownHand.capacity + delta.handCapacityDelta < 0)
  )
    issues.push("invalid_hand_capacity_delta");
  if (delta.agendaPointDelta) {
    try {
      validateRange(delta.agendaPointDelta, "agenda_point_delta");
      if (
        !Number.isSafeInteger(delta.agendaPointDelta.minimum) ||
        !Number.isSafeInteger(delta.agendaPointDelta.maximum) ||
        frame.ownAgendaPoints.minimum + delta.agendaPointDelta.minimum < 0
      ) {
        issues.push("invalid_agenda_point_payment");
      }
    } catch (error) {
      if (error instanceof TurnProjectionError) issues.push(...error.issues);
      else throw error;
    }
  }
  const zoneInstances = new Map(
    frame.ownKnownZones.map((zone) => [zone.zoneId, new Set(zone.instanceIds)]),
  );
  for (const move of delta.knownZoneMoves) {
    if (!zoneInstances.get(move.fromZoneId)?.has(move.instanceId)) {
      issues.push("known_zone_move_source_mismatch");
    }
  }
  if (delta.boundary && delta.boundary.boundaryKind === "engine_continuation") {
    if (delta.boundary.residualTurnValueBasis !== "remaining_capacity") {
      issues.push("engine_continuation_with_speculative_value");
    }
  }
  return issues;
}

function exactAgendaPointCost(candidate: ActionSemanticCandidate): number {
  const cost = candidate.costProfile.agendaPointCost;
  if (
    candidate.costProfile.costKnownStatus !== "known" ||
    !Number.isSafeInteger(cost) ||
    (cost as number) < 0
  ) {
    throw new TurnProjectionError("candidate_not_projectable", [
      "agenda_point_cost_not_exact",
    ]);
  }
  return cost as number;
}

function validateRestrictedCapacityDelta(
  frame: ProjectedDecisionFrame,
  delta: TurnProjectionDelta,
  issues: string[],
): void {
  const remainingByTokenId = new Map(
    frame.actionCapacityLedger.restrictedTokens.map((token) => [
      token.tokenId,
      token.remaining,
    ]),
  );
  for (const consume of delta.restrictedActionCapacityConsumes ?? []) {
    if (
      consume.tokenId.trim().length === 0 ||
      !Number.isSafeInteger(consume.amount) ||
      consume.amount <= 0
    ) {
      issues.push("invalid_restricted_capacity_consume");
      continue;
    }
    const remaining = remainingByTokenId.get(consume.tokenId) ?? 0;
    if (consume.amount > remaining) {
      issues.push("restricted_capacity_overconsumed");
      continue;
    }
    remainingByTokenId.set(consume.tokenId, remaining - consume.amount);
  }
  const tokenById = new Map(
    frame.actionCapacityLedger.restrictedTokens.map((token) => [
      token.tokenId,
      token,
    ]),
  );
  const addedTokenIds = new Set<string>();
  for (const add of delta.restrictedActionCapacityAdds ?? []) {
    if (
      add.tokenId.trim().length === 0 ||
      addedTokenIds.has(add.tokenId) ||
      !Number.isSafeInteger(add.remaining) ||
      add.remaining <= 0 ||
      add.expiresAt.trim().length === 0 ||
      add.allowedActionTypes.length === 0 ||
      add.allowedActionTypes.some(
        (actionType) => actionType.trim().length === 0,
      )
    ) {
      issues.push("invalid_restricted_capacity_add");
      continue;
    }
    addedTokenIds.add(add.tokenId);
    const existing = tokenById.get(add.tokenId);
    const remaining = remainingByTokenId.get(add.tokenId) ?? 0;
    if (existing) {
      const previousTypes = sortedUnique(existing.allowedActionTypes);
      const addedTypes = sortedUnique(add.allowedActionTypes);
      if (
        existing.expiresAt !== add.expiresAt ||
        previousTypes.length !== addedTypes.length ||
        previousTypes.some(
          (actionType, index) => actionType !== addedTypes[index],
        )
      ) {
        issues.push("conflicting_restricted_capacity_add");
      }
    }
    if (!Number.isSafeInteger(remaining + add.remaining)) {
      issues.push("invalid_restricted_capacity_total");
    }
  }
}

function applyRestrictedCapacityDelta(
  frame: ProjectedDecisionFrame,
  delta: TurnProjectionDelta,
): ProjectedRestrictedActionToken[] {
  const tokens = new Map(
    frame.actionCapacityLedger.restrictedTokens.map((token) => [
      token.tokenId,
      structuredClone(token),
    ]),
  );
  for (const consume of delta.restrictedActionCapacityConsumes ?? []) {
    const current = tokens.get(consume.tokenId);
    if (!current) continue;
    const remaining = current.remaining - consume.amount;
    if (remaining > 0) tokens.set(consume.tokenId, { ...current, remaining });
    else tokens.delete(consume.tokenId);
  }
  for (const add of delta.restrictedActionCapacityAdds ?? []) {
    const current = tokens.get(add.tokenId);
    tokens.set(add.tokenId, {
      ...structuredClone(add),
      remaining: (current?.remaining ?? 0) + add.remaining,
      allowedActionTypes: sortedUnique(add.allowedActionTypes),
    });
  }
  return [...tokens.values()].sort((left, right) =>
    left.tokenId.localeCompare(right.tokenId),
  );
}

function projectServerPostures(
  frame: ProjectedDecisionFrame,
  zones: Map<string, string[]>,
  delta: TurnProjectionDelta,
): ProjectedDecisionFrame["serverPostures"] {
  const serverPostures = new Map(
    frame.serverPostures.map((entry) => [entry.serverId, { ...entry }]),
  );
  for (const update of delta.boardUpdates) {
    if (update.serverId && !serverPostures.has(update.serverId)) {
      serverPostures.set(update.serverId, {
        serverId: update.serverId,
        ownIceCount: 0,
        ownRootCount: 0,
        visibleOpponentCardCount: 0,
      });
    }
  }
  for (const id of delta.removedServerIds ?? []) {
    serverPostures.delete(id);
    zones.delete("server:" + id + ":root");
    zones.delete("server:" + id + ":ice");
  }
  for (const server of serverPostures.values()) {
    server.ownIceCount =
      zones.get("server:" + server.serverId + ":ice")?.length ?? 0;
    server.ownRootCount =
      zones.get("server:" + server.serverId + ":root")?.length ?? 0;
  }
  return [...serverPostures.values()].sort((left, right) =>
    left.serverId.localeCompare(right.serverId),
  );
}

function projectedKnownZones(
  input: AiDecisionInput,
): ProjectedKnownZoneState[] {
  const zones: ProjectedKnownZoneState[] = [
    {
      zoneId: "own_hand",
      instanceIds: input.playerView.own.gripOrHq.map((card) => card.instanceId),
    },
    {
      zoneId: "own_discard",
      instanceIds: input.playerView.own.heapOrArchives.map(
        (card) => card.instanceId,
      ),
    },
    {
      zoneId: "own_scored",
      instanceIds: input.playerView.own.scoreArea.map(
        (card) => card.instanceId,
      ),
    },
    {
      zoneId: "own_rig",
      instanceIds: (input.playerView.own.rig ?? []).map(
        (card) => card.instanceId,
      ),
    },
  ];
  for (const server of input.playerView.servers) {
    zones.push({
      zoneId: `server:${server.id}:ice`,
      instanceIds: server.ice
        .filter((card) => card.owner === input.side)
        .map((card) => card.instanceId),
    });
    zones.push({
      zoneId: `server:${server.id}:root`,
      instanceIds: server.root
        .filter((card) => card.owner === input.side)
        .map((card) => card.instanceId),
    });
  }
  return zones
    .map((zone) => ({
      ...zone,
      instanceIds: sortedUnique(zone.instanceIds),
    }))
    .sort((left, right) => left.zoneId.localeCompare(right.zoneId));
}

function projectedOwnBoard(input: AiDecisionInput): ProjectedKnownBoardCard[] {
  const cards: ProjectedKnownBoardCard[] = [];
  for (const card of input.playerView.own.rig ?? []) {
    cards.push(boardCard(card, "own_rig"));
  }
  for (const server of input.playerView.servers) {
    for (const card of server.ice) {
      if (card.owner === input.side) {
        cards.push(boardCard(card, `server:${server.id}:ice`, server.id));
      }
    }
    for (const card of server.root) {
      if (card.owner === input.side) {
        cards.push(boardCard(card, `server:${server.id}:root`, server.id));
      }
    }
  }
  return cards.sort((left, right) =>
    left.instanceId.localeCompare(right.instanceId),
  );
}

function projectedVisibleOpponentBoard(input: AiDecisionInput): string[] {
  const ids = [
    ...(input.playerView.opponent.rig ?? []).map((card) => card.instanceId),
    ...input.playerView.servers.flatMap((server) =>
      [...server.ice, ...server.root]
        .filter((card) => card.owner !== input.side && card.known)
        .map((card) => card.instanceId),
    ),
  ];
  return sortedUnique(ids);
}

function boardCard(
  card: VisibleCard,
  zoneId: string,
  serverId?: string,
): ProjectedKnownBoardCard {
  return {
    instanceId: card.instanceId,
    zoneId,
    ...(serverId ? { serverId } : {}),
    advancement: card.advancementCounters ?? 0,
  };
}

function cleanupProjection(
  handCount: ProjectionValueRange,
  capacity: number,
  dispositions: ProjectedDecisionFrame["ownHand"]["dispositions"],
): ProjectedDecisionFrame["projectedCleanup"] {
  const knownDispositionIds = new Set(
    dispositions
      .filter((entry) => entry.disposition !== "assessment_unknown")
      .map((entry) => entry.instanceId),
  );
  const allDispositionIds = dispositions.map((entry) => entry.instanceId);
  return {
    requiredDiscardRange: {
      minimum: Math.max(0, handCount.minimum - capacity),
      maximum: Math.max(0, handCount.maximum - capacity),
    },
    dispositionCoverageComplete:
      allDispositionIds.length === knownDispositionIds.size,
    unclassifiedInstanceIds: allDispositionIds
      .filter((instanceId) => !knownDispositionIds.has(instanceId))
      .sort(),
    discardCandidateInstanceIds: dispositions
      .filter((entry) =>
        ["redundant", "currently_dead", "discard_candidate"].includes(
          entry.disposition,
        ),
      )
      .map((entry) => entry.instanceId)
      .sort(),
  };
}

function withProjectedFrameKey(
  frame: Omit<ProjectedDecisionFrame, "projectedFrameKey">,
): ProjectedDecisionFrame {
  return {
    ...frame,
    projectedFrameKey: turnPlanningFingerprint("projected-frame", frame),
  };
}

function mergedPortfolioForecasts(
  current: readonly ProjectedPlanProgress[],
  updates: readonly ProjectedPlanProgress[],
): ProjectedPlanProgress[] {
  const byId = new Map(
    current.map((entry) => [entry.planInstanceId, structuredClone(entry)]),
  );
  for (const update of updates) {
    byId.set(update.planInstanceId, structuredClone(update));
  }
  return [...byId.values()].sort((left, right) =>
    left.planInstanceId.localeCompare(right.planInstanceId),
  );
}

function sortedReservations(
  reservations: readonly ProjectedResourceReservation[],
): ProjectedResourceReservation[] {
  return [...reservations]
    .map((reservation) => structuredClone(reservation))
    .sort((left, right) =>
      left.reservationId.localeCompare(right.reservationId),
    );
}

function exactRange(value: number): ProjectionValueRange {
  return { minimum: value, maximum: value };
}

function range(minimum: number, maximum: number): ProjectionValueRange {
  return { minimum, maximum };
}

function addRanges(
  left: ProjectionValueRange,
  right: ProjectionValueRange,
): ProjectionValueRange {
  return {
    minimum: left.minimum + right.minimum,
    maximum: left.maximum + right.maximum,
  };
}

function nonNegativeRange(value: ProjectionValueRange): ProjectionValueRange {
  return {
    minimum: Math.max(0, value.minimum),
    maximum: Math.max(0, value.maximum),
  };
}

function validateRange(value: ProjectionValueRange, label: string): void {
  if (
    !Number.isFinite(value.minimum) ||
    !Number.isFinite(value.maximum) ||
    value.minimum > value.maximum
  ) {
    throw new TurnProjectionError("invalid_projection_range", [
      `invalid_range:${label}`,
    ]);
  }
}

function sortedUnique(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}
