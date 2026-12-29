import { applyPublicRezStateCostContext } from "./game/events/public-rez-state-cost-context";
import type { GameState, LegalAction, ServerId } from "@netgrid/shared";
import {
  publicServerLabel,
  publicServerLabelForCard,
  serverChoiceDisplayLabel,
} from "./game/view/server-view";
import {
  applyPublicRunStartAndAccessContext,
  applyPublicRunPaymentContext,
  applyPublicSubroutineBreakContext,
  applyPublicRunContinuationContext,
} from "./game/events/public-run-context";
import { applyPublicInstallContext } from "./game/events/public-install-context";
import { applyPublicChoiceContext } from "./game/events/public-choice-context";
import { applyPublicTraceStartContext } from "./game/events/public-trace-context";
import { applyPublicDamageContext } from "./game/events/public-damage-context";
import {
  applyPublicHiddenZoneContext,
  applyPublicHandArchiveChoiceContext,
} from "./game/events/public-hidden-zone-context";
import { applyPublicCardAbilityContext } from "./game/events/public-card-ability-context";
import { applyPublicAdvancementCardProjection } from "./game/events/public-advancement-context";
import type { PublicContextForActionDependencies } from "./game/events/public-context-dependencies";
export type { PublicContextForActionDependencies } from "./game/events/public-context-dependencies";

/**
 * Projects the public context of an already-created Engine action.
 * Domain projections run in order because later fields can refine earlier ones.
 * Projections read game state and write only to this event's context.
 */
export function publicContextForAction(
  state: GameState,
  legalAction: LegalAction,
  deps: PublicContextForActionDependencies,
): Record<string, unknown> {
  if (legalAction.payload?.corpIceRezPaymentChoiceOpened === true) return {};
  if (legalAction.payload?.corpIceRezPaymentCompleted === true) {
    const paidStateCosts: Record<string, unknown> = {};
    applyPublicRezStateCostContext(legalAction, paidStateCosts);
    applyPublicRunPaymentContext(state, legalAction, paidStateCosts);
    return {
      ...paidStateCosts,
      cardId: legalAction.payload.cardId,
      corpIceRezHostedCreditsPaid:
        legalAction.payload.corpIceRezHostedCreditsPaid,
      corpIceRezRegularCreditsPaid:
        legalAction.payload.corpIceRezRegularCreditsPaid,
      rezCostPaid: legalAction.payload.rezCostPaid,
    };
  }
  const context: Record<string, unknown> = {};
  const nextTurnSide = legalAction.payload?.nextTurnSide;
  if (nextTurnSide === "corp" || nextTurnSide === "runner")
    context.nextTurnSide = nextTurnSide;
  for (const key of [
    "runnerBadPublicityResponseOffered",
    "runnerBadPublicityAttempted",
    "runnerBadPublicityPreventedTotal",
    "runnerBadPublicityApplied",
    "badPublicityResponseRezDefinitionId",
    "badPublicityResponseRezCredits",
    "badPublicityPreventionDefinitionId",
    "badPublicityPreventionSysopDefinitionId",
    "badPublicityPreventionCredits",
    "badPublicityPreventedByResponse",
    "iceTrashAttemptOriginDefinitionId",
    "iceTrashAttemptPosition",
    "iceTrashAttemptTargetDefinitionId",
    "iceTrashProtectorDefinitionId",
    "iceTrashAttemptCredits",
    "installedArchivesRecovery",
    "installedArchivesRecoveryCredits",
    "installedArchivesRecoveryActions",
    "selectiveVirusRemovalDefinitionId",
    "selectiveVirusRemovalPaid",
    "selectiveVirusRemovalCount",
    "runnerTitleRecallSourceDefinitionId",
    "mandatoryRunOnlyAction",
    "mandatoryRunSourceDefinitionId",
    "runnerTitleRecallTargetDefinitionId",
    "runnerTitleRecallCopyCount",
    "runnerTitleRecallCredits",
    "runnerTitleRecallRuns",
    "runnerTitleRecallReturned",
    "runnerTitleRecallPaidCredits",
    "paidBreakerReactionWindow",
    "paidBreakerReactionDeclined",
    "paidBreakerContinued",
    "paidBreakerCompletedIndexes",
    "paidBreakerCountertracePlayed",
    "paidBreakerCountertraceSourceDefinitionId",
    "paidBreakerCountertraceIceDefinitionId",
    "paidBreakerCountertracePlayCredits",
    "paidBreakerCountertraceIndex",
    "paidBreakerCountertraceSettled",
    "paidBreakerCountertracePreventedIndex",
    "paidBreakerCountertraceRetryCredits",
    "paidBreakerCountertraceCleanupSourceDefinitionId",
    "paidBreakerCountertraceCleanupIceDefinitionId",
    "paidBreakerCountertraceTrashedIce",
    "paidBreakerCountertraceCorpActionDebt",
    "paidBreakerCountertraceCorpActionDebtAfter",
  ]) {
    const value = legalAction.payload?.[key];
    if (
      typeof value === "number" ||
      typeof value === "boolean" ||
      (key === "paidBreakerCompletedIndexes" &&
        typeof value === "string" &&
        /^(?:\d+(?:,\d+)*)?$/.test(value))
    )
      context[key] = value;
  }

  const virusRemoval=legalAction.payload;
  if (virusRemoval?.selectiveVirusRemovalMode==="main" || virusRemoval?.selectiveVirusRemovalMode==="turn_start")
    context.selectiveVirusRemovalMode=virusRemoval.selectiveVirusRemovalMode;
  if (virusRemoval?.selectiveVirusRemovalStage==="opened" || virusRemoval?.selectiveVirusRemovalStage==="complete")
    context.selectiveVirusRemovalStage=virusRemoval.selectiveVirusRemovalStage;

  const scoredVault = legalAction.payload;
  if (scoredVault?.scoredAgendaHostedOperationStage === "offered" ||
      scoredVault?.scoredAgendaHostedOperationStage === "stored" ||
      scoredVault?.scoredAgendaHostedOperationStage === "declined") {
    const host = scoredVault.scoredAgendaHostedOperationHostDefinitionId;
    if (typeof host !== "number" || !Number.isSafeInteger(host))
      throw Error("public_scored_agenda_operation_host_unbound");
    context.scoredAgendaHostedOperationHostDefinitionId = host;
    context.scoredAgendaHostedOperationStage = scoredVault.scoredAgendaHostedOperationStage;
    if (scoredVault.scoredAgendaHostedOperationStage === "offered") {
      const amount = scoredVault.scoredAgendaHostedOperationMaximum;
      if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0)
        throw Error("public_scored_agenda_operation_host_allowance_unbound");
      context.scoredAgendaHostedOperationMaximum = amount;
    } else {
      const count = scoredVault.scoredAgendaHostedOperationCount;
      const ids = scoredVault.scoredAgendaHostedOperationDefinitionIds;
      if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0 ||
          typeof ids !== "string" || !/^(?:[1-9]\d*(?:,[1-9]\d*)*)?$/.test(ids) ||
          (ids ? ids.split(",").length : 0) !== count)
        throw Error("public_scored_agenda_operation_host_result_unbound");
      context.scoredAgendaHostedOperationCount = count;
      context.scoredAgendaHostedOperationDefinitionIds = ids;
    }
  }
  if (scoredVault?.corpOperationOrigin === "scored_agenda_hosted" &&
      typeof scoredVault.corpOperationHostDefinitionId === "number") {
    context.corpOperationHostDefinitionId = scoredVault.corpOperationHostDefinitionId;
    context.corpOperationOrigin = scoredVault.corpOperationOrigin;
    context.corpOperationHostPlayCredits = legalAction.type === "play_operation"
      ? legalAction.costs.reduce((sum,c)=>sum+(c.credits ?? 0),0)
      : Number(scoredVault.paidBreakerCountertracePlayCredits ?? 0);
    context.corpOperationHostPlayActions = legalAction.type === "play_operation"
      ? legalAction.costs.reduce((sum,c)=>sum+(c.clicks ?? 0),0)
      : 0;
  }
  const iceTrashResult = legalAction.payload?.iceTrashAttemptResult;
  const iceTrashServer = legalAction.payload?.iceTrashAttemptServerId;
  if (
    typeof iceTrashResult === "string" &&
    [
      "offered",
      "rezzed",
      "rezzed_then_trashed",
      "deferred",
      "prevented",
      "trashed",
    ].includes(iceTrashResult) &&
    typeof iceTrashServer === "string" &&
    state.corp.servers.some((s) => s.id === iceTrashServer)
  ) {
    context.iceTrashAttemptResult = iceTrashResult;
    context.iceTrashAttemptServerId = iceTrashServer;
  }

  const cardId =
    typeof legalAction.payload?.cardId === "string"
      ? legalAction.payload.cardId
      : typeof legalAction.payload?.accessedCardId === "string"
        ? legalAction.payload.accessedCardId
        : undefined;
  const sourceCardId =
    typeof legalAction.source === "string" &&
    state.cardInstances[legalAction.source]
      ? legalAction.source
      : undefined;
  if (legalAction.type === "pump_breaker") {
    const pumpStrengthAmount =
      typeof legalAction.payload?.pumpStrengthAmount === "number"
        ? legalAction.payload.pumpStrengthAmount
        : deps.pumpAmountForLegalAction(state, legalAction);
    const pumpBreakerCreditCost = deps.creditCostForAction(legalAction);
    context.pumpStrengthAmount = pumpStrengthAmount;
    context.pumpBreakerCreditCost = pumpBreakerCreditCost;
    context.pumpStrengthDuration = legalAction.payload?.pumpStrengthDuration;
    const breakerId =
      typeof legalAction.payload?.breakerId === "string"
        ? legalAction.payload.breakerId
        : undefined;
    // A pump action already reveals its installed Icebreaker. Retain the
    // public instance reference solely so UI projections can distinguish
    // consecutive pumps of different copies without inferring game state.
    if (breakerId) context.pumpBreakerId = breakerId;
    if (breakerId && state.cardInstances[breakerId]) {
      const strength = deps.breakerStrengthAfter(state, breakerId);
      if (strength !== undefined) context.breakerStrengthAfter = strength;
    }
  }
  const serverLabel =
    publicServerLabelForCard(state, cardId) ??
    publicServerLabel(state, legalAction.payload?.serverId);
  const agendaId = cardId ?? sourceCardId;
  if (serverLabel) context.serverLabel = serverLabel;
  applyPublicRunStartAndAccessContext(
    state,
    legalAction,
    context,
    cardId,
    deps,
  );
  applyPublicInstallContext(state, legalAction, context, cardId, deps);
  if (
    legalAction.payload?.abilityId === "broken_ice_virus_counter" ||
    legalAction.payload?.abilityId === "broken_ice_virus_counter_choice"
  ) {
    for (const key of [
      "brokenIceVirusCounterCandidateCount",
      "brokenIceVirusCounterAdded",
      "virusCounterAdded",
      "virusCountersAfter",
      "remainingCounters",
    ]) {
      const value = legalAction.payload?.[key];
      if (typeof value === "number") context[key] = value;
    }
    // A public count binds the complete set of per-assignment receipts.
    if (legalAction.resolvedEffects?.some(effect =>
      effect.kind === "counter_change" && effect.reason === "runner_virus_successful_run" &&
      effect.fortVirusCounter?.targetScope !== undefined) &&
      typeof legalAction.payload.brokenIceVirusCounterAssignmentCount === "number") {
      context.brokenIceVirusCounterAssignmentCount = legalAction.payload.brokenIceVirusCounterAssignmentCount;
    }
    if (
      typeof legalAction.payload.brokenIceVirusCounterChoiceOpened === "boolean"
    )
      context.brokenIceVirusCounterChoiceOpened =
        legalAction.payload.brokenIceVirusCounterChoiceOpened;
    if (typeof legalAction.payload.targetCardDefinitionId === "number")
      context.targetCardDefinitionId =
        legalAction.payload.targetCardDefinitionId;
    if (typeof legalAction.payload.targetServerLabel === "string")
      context.targetServerLabel = legalAction.payload.targetServerLabel;
    if (typeof legalAction.payload.virusCounterType === "string")
      context.virusCounterType = legalAction.payload.virusCounterType;
    if (typeof legalAction.payload.virusCounterLocation === "string")
      context.virusCounterLocation = legalAction.payload.virusCounterLocation;
    if (typeof legalAction.payload.sourceDefinitionId === "number")
      context.sourceDefinitionId = legalAction.payload.sourceDefinitionId;
    if (typeof legalAction.payload.choiceVisibility === "string")
      context.choiceVisibility = legalAction.payload.choiceVisibility;
  }
  if (legalAction.type === "trash_resource") {
    const paid = legalAction.payload?.trashCostPaid;
    if (typeof paid !== "number" || !Number.isSafeInteger(paid) || paid < 0)
      throw Error("public_corp_resource_trash_payment_missing");
    context.trashCostPaid = paid;
    context.zoneLabel = "Resource";
    if (legalAction.payload?.hiddenRunnerResource === true) {
      // Trash events for hidden resources keep the same redacted slot contract
      // as install events unless execution explicitly marked the card revealed.
      context.redactedKind = "hidden_runner_resource";
      if (typeof legalAction.payload.hiddenResourceSlotId === "string")
        context.hiddenResourceSlotId = legalAction.payload.hiddenResourceSlotId;
      if (legalAction.payload.hiddenRunnerResourceRevealed === true)
        context.hiddenRunnerResourceRevealed = true;
    }
  }
  if (
    legalAction.type === "trigger_ability" &&
    legalAction.payload?.corpAbility ===
      "trash_new_data_fort_creation_lock_source"
  ) {
    context.zoneLabel = "Resource";
    for (const key of [
      "sourceDefinitionId",
      "trashedCardDefinitionId",
      "trashCostPaid",
      "newDataFortCreationLockRemoved",
      "corpCreditsAfter",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
  }
  if (legalAction.type === "rez_ice" || legalAction.type === "rez_card")
    context.zoneLabel =
      legalAction.payload?.rootRez === true ||
      legalAction.payload?.assetRez === true
        ? "Remote"
        : "ICE";
  if (legalAction.type === "rez_ice" || legalAction.type === "rez_card") {
    for (const key of [
      "rezCostPaid",
      "rezCostReductionAmount",
      "rezCostReductionSourceDefinitionIds",
      "rezSameNameDiscountBlockedSourceDefinitionIds",
      "baseRezCost",
      "variableRezKind",
      "variableRezAdditionalCost",
      "variableRezValue",
      "variableRezCap",
      "effectiveStrengthAfterRez",
      "effectiveTraceLimitAfterRez",
      "effectiveSubroutineCountAfterRez",
      "selectedSubtypesAfterRez",
      "discountedRezSourceCardId",
      "discountedRezSourceDefinitionId",
      "discountedRezCostBase",
      "temporaryDerezAfterRun",
      "temporaryDiscountedRunEndDerez",
      "v1922RunnerProgramAbility",
      "sourceDefinitionId",
      "counterType",
      "addedCounterAmount",
      "hostedCreditsAdded",
      "hostedCreditsAfter",
      "remainingCounters",
      "rezInterruptSourceCardId",
      "rezzedCardDefinitionId",
      "serverLabel",
      "rezInterruptChoiceOpened",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
  }
  applyPublicRunPaymentContext(state, legalAction, context);
  if (
    legalAction.type === "break_subroutine" &&
    typeof legalAction.payload?.postBreakStealthLoss === "number"
  ) {
    context.postBreakStealthLoss = legalAction.payload.postBreakStealthLoss;
  }
  if (
    legalAction.type === "break_subroutine" &&
    typeof legalAction.payload?.breakSubroutineCount === "number"
  ) {
    context.breakSubroutineCount = legalAction.payload.breakSubroutineCount;
  }
  applyPublicSubroutineBreakContext(legalAction, context);
  if (
    legalAction.type === "break_subroutine" &&
    legalAction.payload?.multiBreakSubroutines === true
  ) {
    context.multiBreakSubroutines = true;
  }
  if (
    legalAction.type === "resolve_choice" &&
    typeof legalAction.payload?.postBreakStealthLoss === "number"
  ) {
    context.postBreakStealthLoss = legalAction.payload.postBreakStealthLoss;
  }
  if (typeof legalAction.payload?.postBreakStealthLossPending === "number") {
    context.postBreakStealthLossPending =
      legalAction.payload.postBreakStealthLossPending;
  }
  if (legalAction.type === "remove_tag") {
    context.amount = Number(legalAction.payload?.removeTagAmount ?? 1);
    for (const key of [
      "tagRemovalRecurringCreditsSpent",
      "runnerCreditsSpent",
      "tagRemovalCreditSourceDefinitionIds",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
  } else if (legalAction.type === "draw_card" && legalAction.side === "runner") {
    context.amount = legalAction.payload?.drawnCount;
    if (context.amount === 0 && state.runnerDrawSequence) context.runnerDrawPending = true;
  } else if (legalAction.type === "activated_card_ability") {
    const payload = legalAction.payload ?? {};
    if (Number.isInteger(payload.gainedCredits)) {
      context.amount = Number(payload.gainedCredits);
    } else if (Number.isInteger(payload.drawnCards)) {
      context.amount = Number(payload.drawnCards);
    } else if (Number.isInteger(payload.drawnCount)) {
      context.amount = Number(payload.drawnCount);
    }
    if (typeof payload.sourceDefinitionId === "number")
      context.sourceDefinitionId = payload.sourceDefinitionId;
  } else if (legalAction.type === "gain_credit") {
    if (Number.isInteger(legalAction.payload?.gainCreditsAmount)) {
      context.amount = Number(legalAction.payload?.gainCreditsAmount);
    } else if (legalAction.payload?.traceStarted !== true) {
      context.amount = 1;
    }
    if (typeof legalAction.payload?.sourceDefinitionId === "number")
      context.sourceDefinitionId = legalAction.payload.sourceDefinitionId;
    const agendaPointCostPaid = legalAction.payload?.agendaPointCostPaid;
    if (Number.isInteger(agendaPointCostPaid))
      context.agendaPointCostPaid = Number(agendaPointCostPaid);
  }
  applyPublicChoiceContext(state, legalAction, context);
  applyPublicRunContinuationContext(state, legalAction, context);
  applyPublicTraceStartContext(state, legalAction, context);
  if (legalAction.type === "play_operation") {
    for (const key of [
      "gainedCredits",
      "drawnCards",
      "corpCreditsAfter",
      "corpClicksAfter",
      "gainedActions",
      "tagsAdded",
      "runnerTagsAfter",
      "trashedResourceCount",
      "trashedResourceDefinitionIds",
      "hardwareTrashByCounterTrashCount",
      "hardwareTrashByCounterChoiceOpened",
      "eligibleHardwareCount",
      "eligibleResourceCount",
      "runnerInstalledMultiTrashChoiceOpened",
      "runnerInstalledMultiTrashMinimumTargets",
      "runnerInstalledMultiTrashMaximumTargets",
      "runnerInstalledMultiTrashOrdering",
      "runnerInstalledMultiTrashTargetCount",
      "trashedHardwareCount",
      "trashedHardwareDefinitionIds",
      "runnerRunAttemptsLastTurn",
      "classicCorpUtilityAbility",
      "temporaryRunnerMemoryLimitReduction",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
  }
  if (legalAction.type === "play_event") {
    for (const key of [
      "runnerEventAbility",
      "xValue",
      "damageCannotBePrevented",
      "damageType",
      "damageAmount",
      "cardsTrashed",
      "coreDamageAfter",
      "runnerMaxHandSizeAfter",
      "flatline",
      "gainedCredits",
      "runnerCreditsAfter",
      "hostedCreditsSpent",
      "hostedCreditSourceDefinitionIds",
      "normalCreditsSpent",
      "corruptedAgendaCount",
      "corruptedAgendaDefinitionIds",
      "agendaPointsLost",
      "corpBonusAgendaPointsAfter",
      "spentAgendaDefinitionIds",
      "tagsAdded",
      "runnerTagsAfter",
      "specialZone",
      "specialZoneVisibility",
      "sourceDefinitionId",
      "delayedEffectInstanceId",
      "nextAgendaAccessCreditGainAmount",
      "agendaPointBonus",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
  }
  if (legalAction.type === "purge_virus_counters") {
    context.purgedCounterType = "virus";
    context.purgedVirusCounters = legalAction.payload?.purgedVirusCounters ?? 0;
  }
  if (legalAction.type === "purge_runner_virus_counters") {
    context.purgedCounterType = "runner_virus";
    context.purgeModel = legalAction.payload?.purgeModel;
    context.purgedRunnerVirusCounters =
      legalAction.payload?.purgedRunnerVirusCounters ?? 0;
    context.purgedCounterSummary = legalAction.payload?.purgedCounterSummary;
    context.actionDebtAdded = legalAction.payload?.actionDebtAdded;
    context.corpActionDebtTotalAfter =
      legalAction.payload?.corpActionDebtTotalAfter;
    context.timingWindowId = legalAction.payload?.timingWindowId;
    context.timingFamily = legalAction.payload?.timingFamily;
  }
  if (legalAction.type === "forgo_action") {
    context.actionDebtPaid = legalAction.payload?.actionDebtPaid;
    context.corpActionDebtTotalBefore =
      legalAction.payload?.corpActionDebtTotalBefore;
    context.corpActionDebtTotalAfter =
      legalAction.payload?.corpActionDebtTotalAfter;
    context.corpClicksAfter = legalAction.payload?.corpClicksAfter;
  }
  if (typeof legalAction.payload?.scoredAgendaFreeRezFreeRez === "boolean")
    context.scoredAgendaFreeRezFreeRez =
      legalAction.payload.scoredAgendaFreeRezFreeRez;
  if (typeof legalAction.payload?.scoredAgendaFreeRezChoiceOpened === "boolean")
    context.scoredAgendaFreeRezChoiceOpened =
      legalAction.payload.scoredAgendaFreeRezChoiceOpened;
  if (
    typeof legalAction.payload?.scoredAgendaFreeRezCandidateCount === "number"
  )
    context.scoredAgendaFreeRezCandidateCount =
      legalAction.payload.scoredAgendaFreeRezCandidateCount;
  if (typeof legalAction.payload?.scoredAgendaFreeRezDeclined === "boolean")
    context.scoredAgendaFreeRezDeclined =
      legalAction.payload.scoredAgendaFreeRezDeclined;
  if (typeof legalAction.payload?.scoredAgendaFreeRezTarget === "string")
    context.scoredAgendaFreeRezTarget =
      legalAction.payload.scoredAgendaFreeRezTarget;
  if (
    typeof legalAction.payload?.scoredAgendaFreeRezTargetDefinitionId ===
    "number"
  )
    context.scoredAgendaFreeRezTargetDefinitionId =
      legalAction.payload.scoredAgendaFreeRezTargetDefinitionId;
  applyPublicHiddenZoneContext(legalAction, context, state);
  if (typeof legalAction.payload?.archivesAutoAccessedCount === "number")
    context.archivesAutoAccessedCount =
      legalAction.payload.archivesAutoAccessedCount;
  for (const key of [
    "accessTrashBaseCost",
    "accessTrashCostModifier",
    "accessTrashTotalCost",
    "upgradeTrashRecurringCreditsAvailable",
    "upgradeTrashRecurringCreditsSpent",
    "poltergeistRecurringCreditsAvailable",
    "poltergeistRecurringCreditsSpent",
    "runnerCreditsSpent",
  ]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number") context[key] = value;
  }
  if (
    typeof legalAction.payload?.accessTrashCostSourceDefinitionIds === "string"
  )
    context.accessTrashCostSourceDefinitionIds =
      legalAction.payload.accessTrashCostSourceDefinitionIds;
  if (typeof legalAction.payload?.accessTrashCostSourceTitles === "string")
    context.accessTrashCostSourceTitles =
      legalAction.payload.accessTrashCostSourceTitles;
  if (typeof legalAction.payload?.v1922RunnerProgramAbility === "string")
    if (typeof legalAction.payload.v1922RunnerProgramAbility === "string")
      context.v1922RunnerProgramAbility =
        legalAction.payload.v1922RunnerProgramAbility;
  if (typeof legalAction.payload?.runnerHardwareAbility === "string")
    context.runnerHardwareAbility = legalAction.payload.runnerHardwareAbility;
  if (typeof legalAction.payload?.printedDamageAmount === "number")
    context.printedDamageAmount = legalAction.payload.printedDamageAmount;
  if (typeof legalAction.payload?.stealCost === "number")
    // Steal-cost fields may include current-access persistence; the cost layer
    // owns that rule and this module only reports the already-quoted result.
    context.stealCost = legalAction.payload.stealCost;
  if (typeof legalAction.payload?.stealAdditionalCost === "number")
    context.stealAdditionalCost = legalAction.payload.stealAdditionalCost;
  if (typeof legalAction.payload?.stealCostSourceDefinitionIds === "string")
    context.stealCostSourceDefinitionIds =
      legalAction.payload.stealCostSourceDefinitionIds;
  if (typeof legalAction.payload?.stealCostSourceTitles === "string")
    context.stealCostSourceTitles = legalAction.payload.stealCostSourceTitles;
  if (legalAction.payload?.stealCostPersistedForCurrentAccess === true)
    context.stealCostPersistedForCurrentAccess = true;
  for (const key of ["runTrashCostPersistedJson", "runTrashCostExpiredJson"]) {
    if (typeof legalAction.payload?.[key] === "string")
      context[key] = legalAction.payload[key];
  }
  if (legalAction.payload?.publicRevealKind)
    context.revealKind = legalAction.payload.publicRevealKind;
  if (typeof legalAction.payload?.publicRevealKind === "string")
    context.publicRevealKind = legalAction.payload.publicRevealKind;
  if (typeof legalAction.payload?.publicRevealDefinitionId === "number")
    context.publicRevealDefinitionId =
      legalAction.payload.publicRevealDefinitionId;
  if (legalAction.payload?.hiddenRunnerResourceRevealed === true) {
    context.hiddenRunnerResourceRevealed = true;
    if (typeof legalAction.payload.hiddenResourceSlotId === "string")
      context.hiddenResourceSlotId = legalAction.payload.hiddenResourceSlotId;
  }
  if (typeof legalAction.payload?.exposedServerId === "string")
    context.exposedServerId = legalAction.payload.exposedServerId;
  if (
    legalAction.type === "move_to_set_aside" ||
    legalAction.type === "move_to_removed_from_game" ||
    legalAction.type === "return_from_set_aside"
  ) {
    context.specialZone = legalAction.payload?.specialZone;
    context.specialZoneVisibility = legalAction.payload?.specialZoneVisibility;
    context.specialZoneReason = legalAction.payload?.specialZoneReason;
    context.redactedKind = "special_zone";
  }
  if (legalAction.type === "change_card_control") {
    context.oldController = legalAction.payload?.oldController;
    context.newController = legalAction.payload?.newController;
    context.ownershipChanged = false;
    context.controlChangeReason = legalAction.payload?.controlChangeReason;
    context.redactedKind = "control_change";
  }
  if (typeof legalAction.payload?.badPublicityAfter === "number")
    context.badPublicityAfter = legalAction.payload.badPublicityAfter;
  if (typeof legalAction.payload?.targetCount === "number")
    context.targetCount = legalAction.payload.targetCount;
  if (typeof legalAction.payload?.targetCardDefinitionIds === "string")
    context.targetCardDefinitionIds =
      legalAction.payload.targetCardDefinitionIds;
  if (typeof legalAction.payload?.removedTags === "number")
    context.removedTags = legalAction.payload.removedTags;
  if (typeof legalAction.payload?.discardedCardsCount === "number")
    context.discardedCardsCount = legalAction.payload.discardedCardsCount;
  if (typeof legalAction.payload?.runnerTagsAfter === "number")
    context.runnerTagsAfter = legalAction.payload.runnerTagsAfter;
  if (legalAction.payload?.secretSpendGuessRun === true)
    context.secretSpendGuessRun = true;
  // Hosted-credit and counter values copied below are public summaries already
  // produced by execution. Keep this list as presentation wiring, not as a
  // general counter-engine policy layer.
  for (const key of [
    "gainedCredits",
    "creditGainBaseAmount",
    "creditGainBonusAmount",
    "creditGainModifierSourceDefinitionIds",
    "creditGainRequestedAmount",
    "creditGainInterceptedAmount",
    "firstPrepCreditGainBonus",
    "firstPrepCreditGainBonusSourceDefinitionIds",
    "runnerCreditsAfter",
    "corpCreditsAfter",
    "paidCredits",
    "endedRun",
    "runnerUtilityAbility",
    "resourceAbility",
    "spentAgendaCardId",
    "counterType",
    "addedCounterAmount",
    "removedCounterAmount",
    "remainingCounters",
    "exposureThreshold",
    "exposureActive",
    "hostedCreditsAdded",
    "hostedCreditsTaken",
    "hostedCreditsAfter",
    "shortTermContractTrashed",
    "gainCreditsAmount",
    "removePowerCounterAmount",
    "drawCardsAmount",
    "drawnCount",
    "drawReplacementSourceTitle",
    "drawReplacementSourceDefinitionId",
    "drawReplacementTrashEffectId",
    "corpDrawResultEffectId",
    "drawReplacementExtraDrawn",
    "strategicPlanningGroupChoiceResolved",
    "strategicPlanningGroupBaseDrawCount",
    "strategicPlanningGroupAdditionalDrawCount",
    "strategicPlanningGroupDrawnCardCount",
    "strategicPlanningGroupNetDrawCount",
    "bottomedCardCount",
    "corpMandatoryDraw",
    "corpMandatoryDrawCompleted",
    "corpMandatoryCardCount",
    "corpMandatoryAdditionalCardCount",
    "corpMandatoryTotalBaseDrawCount",
    "corpMandatoryAgendaCardCount",
    "corpMandatoryOptionalAgendaCardCount",
    "corpMandatorySkivvissCardCount",
    "corpMandatoryAdditionalSourceCount",
    "corpMandatoryAdditionalSourceDefinitionIds",
    "selectedAdditionalDrawCount",
    "turnStartTagRollOpenedSourceDefinitionId",
    "crashEverettChoiceOpened",
    "crashEverettDisposition",
    "returnedToStackTop",
    "runnerGripAfter",
    "drawTaxSourceCount",
    "drawTaxDecision",
    "drawTaxCreditsPaid",
    "drawTaxTagsAdded",
    "drawTaxTags",
    "drawTaxProjectedDrawCount",
    "obligationDebtActive",
    "creditGainDiverted",
    "traceHostedCreditsAdded",
    "cryingCountersAfter",
    "linkModifierAmount",
    "runSpendingCap",
    "runSpendingCapSpent",
    "runActionSpendingCapActive",
    "hardwareTrashByCounterTrashCount",
    "hardwareTrashByCounterChoiceOpened",
    "eligibleHardwareCount",
    "eligibleResourceCount",
    "runnerInstalledMultiTrashChoiceOpened",
    "accessTrashRequiresRipCounter",
    "runnerInstalledMultiTrashChooser",
    "runnerInstalledMultiTrashMinimumTargets",
    "runnerInstalledMultiTrashMaximumTargets",
    "runnerInstalledMultiTrashOrdering",
    "runnerInstalledMultiTrashTargetCount",
    "trashedHardwareCount",
    "trashedHardwareDefinitionIds",
    "trashedResourceCount",
    "trashedResourceDefinitionIds",
    "movedAdvancementCounters",
    "creditsLost",
    "tagsAdded",
    "runnerTagsAfter",
    "badPublicityAdded",
    "corpBadPublicityBefore",
    "corpBadPublicityAfter",
    "requiredInstallRun",
    "postBreakStealthBreakerDefinitionId",
    "sourceVisibility",
    "sourceDefinitionId",
    "sourceZone",
    "destinationZone",
    "returnedCardDefinitionId",
    "returnedCount",
    "returnedToGrip",
    "subroutineIndex",
    "targetCardDefinitionId",
    "targetIceDefinitionId",
    "targetIcePositionLabel",
    "iceStrengthBefore",
    "iceStrengthAfter",
    "iceStrengthBonusApplied",
    "iceStrengthMaxCap",
    "breakSubroutineBaseCost",
    "checkedIceCount",
    "successfulRunForceRezCreditCost",
    "rezzedIceCount",
    "rezCostPaid",
    "rezBaseCreditCostWaived",
    "rezAdditionalCreditsPaid",
    "rezAgendaPointsPaid",
    "effectDrivenAdditionalInstallCreditsPaid",
    "effectDrivenAdditionalRezCreditsPaid",
    "effectDrivenRezAgendaPointsPaid",
    "priorityRequisitionChoiceOpened",
    "priorityRequisitionCandidateCount",
    "priorityRequisitionFreeRez",
    "priorityRequisitionDeclined",
    "priorityRequisitionTargetDefinitionId",
    "revealedCount",
    "rezzedMatchingIceCount",
    "countedMatchingIceCount",
    "iceCount",
    "passedIcePosition",
    "serverIceOrderReversed",
    "serverLabel",
    "accessCount",
    "gainedAgendaPoints",
    "targetTrashCount",
    "hardwareTrashCount",
    "programTrashCount",
    "selfDestructTrashedCount",
    "damageAmount",
    "trashedCorpInstalledCardCount",
    "trashedInstalledRunnerHardwareCount",
    "trashedInstalledRunnerProgramCount",
    "netDamageAmount",
    "classicIndiscriminateResponseTeam",
    "runnerGripShuffledIntoStackCount",
    "runnerCardsDrawnAfterGripShuffle",
    "runnerStackAfter",
    "classicIndiscriminateResponseTeamSourceDefinitionIds",
  ]) {
    const value = legalAction.payload?.[key];
    if (value !== undefined) context[key] = value;
  }
  if (legalAction.payload?.bonusRunOnFinish === true)
    context.bonusRunOnFinish = true;
  if (legalAction.payload?.classicIndiscriminateResponseTeam === true) {
    const decision = legalAction.payload.interventionDecision;
    if (decision !== "apply" && decision !== "decline")
      throw new Error("IRT_POST_RUN_DECISION_INVALID");
    context.interventionDecision = decision;
  }
  if (legalAction.payload?.sourceVisibility === "redacted") {
    delete context.sourceDefinitionId;
    delete context.sourceTitle;
    context.redactedKind =
      typeof legalAction.payload.redactedKind === "string"
        ? legalAction.payload.redactedKind
        : "hidden_resource_source";
  }
  if (legalAction.payload?.bypassFirstIce === true)
    context.bypassFirstIce = true;
  if (legalAction.payload?.runStartBypassAutoPassedIce === true) {
    context.runStartBypassAutoPassedIce = true;
    if (
      typeof legalAction.payload.runStartBypassPassedIceDefinitionId ===
      "number"
    )
      context.runStartBypassPassedIceDefinitionId =
        legalAction.payload.runStartBypassPassedIceDefinitionId;
  }
  if (legalAction.payload?.scoredAsAgenda === true)
    context.scoredAsAgenda = true;
  if (typeof legalAction.payload?.sourceTrashed === "boolean")
    context.sourceTrashed = legalAction.payload.sourceTrashed;
  if (
    legalAction.payload?.iceStrengthBonusExpires === "encounter_end" ||
    legalAction.payload?.iceStrengthBonusExpires === "turn_end"
  )
    context.iceStrengthBonusExpires =
      legalAction.payload.iceStrengthBonusExpires;
  if (typeof legalAction.payload?.ambushDefinitionId === "number")
    context.ambushDefinitionId = legalAction.payload.ambushDefinitionId;
  if (typeof legalAction.payload?.tagConditionMet === "boolean")
    context.tagConditionMet = legalAction.payload.tagConditionMet;
  if (typeof legalAction.payload?.damageSkippedReason === "string")
    context.damageSkippedReason = legalAction.payload.damageSkippedReason;
  if (typeof legalAction.payload?.ambushSkippedReason === "string")
    context.ambushSkippedReason = legalAction.payload.ambushSkippedReason;
  if (typeof legalAction.payload?.onScoreGainCredits === "number")
    context.onScoreGainCredits = legalAction.payload.onScoreGainCredits;
  if (
    typeof legalAction.payload?.scoredFortIceStrengthBonusServerId === "string"
  )
    context.scoredFortIceStrengthBonusServerId =
      legalAction.payload.scoredFortIceStrengthBonusServerId;
  if (typeof legalAction.payload?.selectedServerId === "string")
    context.selectedServerId = legalAction.payload.selectedServerId;
  if (typeof legalAction.payload?.selectedServerLabel === "string")
    context.selectedServerLabel = legalAction.payload.selectedServerLabel;
  else if (typeof legalAction.payload?.selectedServerId === "string")
    context.selectedServerLabel = serverChoiceDisplayLabel(
      state,
      legalAction.payload.selectedServerId as Exclude<ServerId, "new_remote">,
    );
  for (const key of [
    "corpPaidRunSubroutineOpened",
    "randomFortRunnerChoiceOpened",
    "randomFortRunnerJackOutChosen",
    "randomFortRedirected",
    "randomFortHasIce",
  ]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "boolean") context[key] = value;
  }
  if (typeof legalAction.payload?.corpPaidRunSubroutinePrice === "number")
    context.corpPaidRunSubroutinePrice =
      legalAction.payload.corpPaidRunSubroutinePrice;
  if (typeof legalAction.payload?.criticalPathSourceDefinitionId === "number" &&
      (legalAction.payload.criticalPathStatus === "paid" || legalAction.payload.criticalPathStatus === "resolved")) {
    context.criticalPathSourceDefinitionId = legalAction.payload.criticalPathSourceDefinitionId;
    context.criticalPathStatus = legalAction.payload.criticalPathStatus;
    for (const key of ["criticalPathPaidCredits", "criticalPathSpentAgendaPoints", "criticalPathDiscardedCount",
      "criticalPathHandLimitBefore", "criticalPathHandLimitAfter", "criticalPathSearchedCount"]) {
      const value = legalAction.payload[key];
      if (typeof value === "number") context[key] = value;
    }
    const mode = legalAction.payload.criticalPathMode;
    if (mode === "click" || mode === "credits") context.criticalPathMode = mode;
    if (legalAction.payload.criticalPathShuffledRd === true) context.criticalPathShuffledRd = true;
  }
  if (typeof legalAction.payload?.multicompileSourceDefinitionId === "number" &&
      typeof legalAction.payload.multicompileStatus === "string") {
    context.multicompileSourceDefinitionId = legalAction.payload.multicompileSourceDefinitionId;
    context.multicompileStatus = legalAction.payload.multicompileStatus;
    for (const key of ["multicompilePublicStepsJson", "multicompileInstallCredits", "multicompileRezCredits"]) {
      const value = legalAction.payload[key];
      if (typeof value === "number" || (key === "multicompilePublicStepsJson" && typeof value === "string"))
        context[key] = value;
    }
  }
  // The chosen Sysop becomes public only after the actual install/rez or move.
  // Never publish the marked source's HQ options, indices, or chosen instance ID.
  for (const key of ["rootSupportStatus", "rootSupportTargetServerId", "rootSupportOriginServerId"]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "string") context[key] = value;
  }
  for (const key of ["rootSupportSourceDefinitionId", "rootSupportTargetDefinitionId", "rootSupportPaid"]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number") context[key] = value;
  }
  if (legalAction.payload?.classicDeflector === true) {
    context.classicDeflector = true;
    const { deflectorBlocked, deflectorChoiceOpened, deflectorCost } = legalAction.payload;
    if (deflectorBlocked === "noTarget" || deflectorBlocked === "insufficientCredits")
      context.deflectorBlocked = deflectorBlocked;
    if (deflectorChoiceOpened === true || deflectorBlocked === "insufficientCredits") {
      if (typeof deflectorCost !== "number" || !Number.isSafeInteger(deflectorCost) || deflectorCost < 0)
        throw Error("public_deflector_cost_missing");
      context.deflectorCost = deflectorCost;
    }
    for (const key of [
      "deflectedRun",
      "deflectorChoiceOpened",
      "deflectorAutoBroken",
      "redirectedToRezzedIce",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "boolean") context[key] = value;
    }
    if (legalAction.type === "resolve_choice" && legalAction.payload.deflectedRun === false) {
      // The declined choice leaves the encounter in its original fort.
      if (!state.run) throw Error("public_deflector_decline_without_run");
      context.serverId = state.run.attackedServerId;
      context.serverLabel = publicServerLabel(state, state.run.attackedServerId);
    }
    if (typeof legalAction.payload.redirectedServerId === "string") {
      const redirectedServerId = legalAction.payload
        .redirectedServerId as Exclude<ServerId, "new_remote">;
      context.selectedServerId = redirectedServerId;
      context.selectedServerLabel = serverChoiceDisplayLabel(
        state,
        redirectedServerId,
      );
    }
  }
  if (typeof legalAction.payload?.agendaAbility === "string")
    context.agendaAbility = legalAction.payload.agendaAbility;
  if (typeof legalAction.payload?.cardDefinitionId === "number")
    context.cardDefinitionId = legalAction.payload.cardDefinitionId;
  if (typeof legalAction.payload?.spentPowerCounters === "number")
    context.spentPowerCounters = legalAction.payload.spentPowerCounters;
  if (typeof legalAction.payload?.gainedCredits === "number")
    context.gainedCredits = legalAction.payload.gainedCredits;
  if (typeof legalAction.payload?.corpRezzedIceThisTurnCount === "number")
    context.corpRezzedIceThisTurnCount =
      legalAction.payload.corpRezzedIceThisTurnCount;
  if (typeof legalAction.payload?.sourceCount === "number")
    context.sourceCount = legalAction.payload.sourceCount;
  for (const key of [
    "targetIceDefinitionId",
    "strengthBonus",
    "cardImplementationDuplicateEachSelfProvidedSubroutinePerCounter",
  ]) {
    const value = legalAction.payload?.[key];
    if (value !== undefined) context[key] = value;
  }
  if (typeof legalAction.payload?.scoreCreditSwingCreditsBefore === "number")
    context.scoreCreditSwingCreditsBefore =
      legalAction.payload.scoreCreditSwingCreditsBefore;
  if (typeof legalAction.payload?.scoreCreditSwingThreshold === "number")
    context.scoreCreditSwingThreshold =
      legalAction.payload.scoreCreditSwingThreshold;
  if (typeof legalAction.payload?.scoreCreditSwingThresholdMet === "boolean")
    context.scoreCreditSwingThresholdMet =
      legalAction.payload.scoreCreditSwingThresholdMet;
  if (legalAction.payload?.onScoreLostAllCredits === true)
    context.onScoreLostAllCredits = true;
  if (typeof legalAction.payload?.corpCreditsAfter === "number")
    context.corpCreditsAfter = legalAction.payload.corpCreditsAfter;
  if (
    legalAction.payload?.agendaAbility ===
    "scored_agenda_credit_until_install_or_rez"
  ) {
    context.agendaAbility = legalAction.payload.agendaAbility;
    if (typeof legalAction.payload.gainedCredits === "number")
      context.gainedCredits = legalAction.payload.gainedCredits;
  }
  applyPublicCardAbilityContext(legalAction, context);
  if (typeof legalAction.payload?.v1919AgendaDifficulty === "number")
    context.v1919AgendaDifficulty = legalAction.payload.v1919AgendaDifficulty;
  if (typeof legalAction.payload?.v1919Overadvance === "number")
    context.v1919Overadvance = legalAction.payload.v1919Overadvance;
  if (typeof legalAction.payload?.v1919BonusAgendaPoints === "number")
    context.v1919BonusAgendaPoints = legalAction.payload.v1919BonusAgendaPoints;
  if (
    typeof legalAction.payload?.overadvanceBonusAgendaPointOveradvance ===
    "number"
  )
    context.overadvanceBonusAgendaPointOveradvance =
      legalAction.payload.overadvanceBonusAgendaPointOveradvance;
  if (typeof legalAction.payload?.overadvanceBonusAgendaPoints === "number")
    context.overadvanceBonusAgendaPoints =
      legalAction.payload.overadvanceBonusAgendaPoints;
  if (typeof legalAction.payload?.overadvanceRecurringCredits === "number")
    context.overadvanceRecurringCredits =
      legalAction.payload.overadvanceRecurringCredits;
  if (typeof legalAction.payload?.projectZurichOveradvance === "number")
    context.projectZurichOveradvance =
      legalAction.payload.projectZurichOveradvance;
  if (typeof legalAction.payload?.runnerVirusCountersPurged === "number")
    context.runnerVirusCountersPurged =
      legalAction.payload.runnerVirusCountersPurged;
  if (typeof legalAction.payload?.runnerVirusCounterPurgeSummary === "string")
    context.runnerVirusCounterPurgeSummary =
      legalAction.payload.runnerVirusCounterPurgeSummary;
  if (
    typeof legalAction.payload?.runnerVirusCounterPreventionChargesAdded ===
    "number"
  )
    context.runnerVirusCounterPreventionChargesAdded =
      legalAction.payload.runnerVirusCounterPreventionChargesAdded;
  if (
    typeof legalAction.payload?.corpRunnerVirusCounterPreventionChargesAfter ===
    "number"
  )
    context.corpRunnerVirusCounterPreventionChargesAfter =
      legalAction.payload.corpRunnerVirusCounterPreventionChargesAfter;
  if (typeof legalAction.payload?.scoredSourceAsAgenda === "boolean")
    context.scoredSourceAsAgenda = legalAction.payload.scoredSourceAsAgenda;
  if (typeof legalAction.payload?.scoredAgendaPointValue === "number")
    context.scoredAgendaPointValue = legalAction.payload.scoredAgendaPointValue;
  if (typeof legalAction.payload?.runnerMemoryUsedAfter === "number")
    context.runnerMemoryUsedAfter = legalAction.payload.runnerMemoryUsedAfter;
  if (legalAction.payload?.installedAsRunnerProgram === true) {
    const memoryCost = legalAction.payload.installedRunnerProgramMemoryCost;
    if (
      legalAction.payload.agendaAccessReplacement !==
        "install_as_runner_program" ||
      typeof memoryCost !== "number" ||
      !Number.isSafeInteger(memoryCost) ||
      memoryCost < 0
    )
      throw Error("public_agenda_program_install_result_invalid");
    context.installedAsRunnerProgram = true;
    context.agendaAccessReplacement =
      legalAction.payload.agendaAccessReplacement;
    context.installedRunnerProgramMemoryCost = memoryCost;
  }
  if (
    typeof legalAction.payload?.cardImplementationSourceCounterType === "string"
  )
    context.cardImplementationSourceCounterType =
      legalAction.payload.cardImplementationSourceCounterType;
  if (
    typeof legalAction.payload?.cardImplementationSourceCounterCost === "number"
  )
    context.cardImplementationSourceCounterCost =
      legalAction.payload.cardImplementationSourceCounterCost;
  if (typeof legalAction.payload?.runEnded === "boolean")
    context.runEnded = legalAction.payload.runEnded;
  if (typeof legalAction.payload?.runSuccessful === "boolean")
    context.runSuccessful = legalAction.payload.runSuccessful;
  for (const key of [
    "delayedEffectInstanceIds",
    "sourceDefinitionIds",
    "sourceTitles",
  ]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "string") context[key] = value;
  }
  for (const key of [
    "agendaPointBonusPending",
    "nextAgendaAccessAgendaPointBonusAmount",
  ]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number") context[key] = value;
  }
  if (legalAction.payload?.nextAgendaAccessCreditGainResolved === true)
    context.nextAgendaAccessCreditGainResolved = true;
  if (legalAction.payload?.nextAgendaAccessAgendaPointConsumed === true)
    context.nextAgendaAccessAgendaPointConsumed = true;
  if (state.winner && state.gameEndReason)
    context.gameEndReason = state.gameEndReason;
  if (state.run?.phase) context.runPhase = state.run.phase;
  if (
    legalAction.type === "steal_agenda" ||
    (legalAction.type === "decline_trash" &&
      legalAction.payload?.delayedAgendaAccessScoreScheduled === true)
  ) {
    const agendaAccessReplacement =
      legalAction.payload?.agendaAccessReplacement;
    if (typeof agendaAccessReplacement === "string")
      context.agendaAccessReplacement = agendaAccessReplacement;
    if (legalAction.payload?.delayedAgendaAccessScoreScheduled === true)
      context.delayedAgendaAccessScoreScheduled = true;
    if (
      typeof legalAction.payload?.delayedAgendaAccessSourceDefinitionId ===
      "number"
    )
      context.delayedAgendaAccessSourceDefinitionId =
        legalAction.payload.delayedAgendaAccessSourceDefinitionId;
  }
  const scoredSide =
    legalAction.type === "score_agenda"
      ? "corp"
      : legalAction.type === "steal_agenda"
        ? "runner"
        : undefined;
  if (
    scoredSide &&
    agendaId &&
    state[scoredSide].scoreArea.includes(agendaId)
  ) {
    const definition = deps.definitionFor(state, agendaId);
    if (definition.type === "agenda") {
      context.agendaPoints = definition.agendaPoints ?? 0;
      const bonusAgendaPoints = deps.cardCounter(state, agendaId, "agenda");
      if (bonusAgendaPoints > 0) context.agendaPointBonus = bonusAgendaPoints;
      context.totalAgendaPoints = state[scoredSide].scoreArea.reduce(
        (sum, scoredAgendaId) =>
          sum + deps.agendaPointsForScoredCard(state, scoredAgendaId),
        0,
      );
    }
  }
  if (
    legalAction.side === "corp" &&
    (legalAction.type === "install_card" || legalAction.type === "advance_card")
  )
    context.redactedKind = "installed_card";

  applyPublicAdvancementCardProjection(state, legalAction, context, deps);

  applyPublicDamageContext(legalAction, context);
  applyPublicHandArchiveChoiceContext(state, context);
  return context;
}
