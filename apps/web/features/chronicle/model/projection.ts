import {
  type MatchEventId,
  type PublicGameEvent,
  isCardDefinitionId,
  type Side,
} from "@netgrid/shared";
import type {
  ChronicleAccessOutcomePlan,
  ChronicleAccessContext,
  ChronicleTranslate,
  ChronicleActionUse,
  ChronicleEventProjectionPlan,
} from "./types";
import {
  stringValue,
  numberValue,
  positiveIntegerValue,
  resolvedEffectsFromPayload,
  payloadNumberValue,
  payloadBooleanValue,
  sideValue,
} from "./payload";
import {
  hasAccessInstalledTrashResult,
  isAccessInstalledTrashPayload,
} from "./chronicle-access-trash";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { corpDrawPublicProgress } from "./chronicle-corp-draw";
import { formatChronicleEvent } from "./event";
import { payloadAbilityId } from "../../actions/action-payload";
import { SOCIAL_ENGINEERING_ID } from "./card-ids";
import { isDiscardPhaseResolution } from "./grouping";
import { formatActionUse } from "./action-use";
import { chronicleChoiceProgressProjection } from "./chronicle-choice-progress";
import { isCompletedDiscardPriceHqReview } from "./chronicle-discard-price-hq";

const EMPTY_EVENT_ID_SET: ReadonlySet<MatchEventId> = new Set();

export function chronicleAccessOutcomePlan(
  events: PublicGameEvent[],
): ChronicleAccessOutcomePlan {
  const suppressedAccessEventIds = new Set<MatchEventId>();
  const accessContextByOutcomeEventId: Record<
    MatchEventId,
    ChronicleAccessContext
  > = {};
  let pendingAccess: PublicGameEvent | undefined;

  for (const event of events) {
    const payload = event.publicPayload ?? {};
    const actionType = stringValue(payload.actionType) ?? event.type;
    if (actionType === "access_card") {
      pendingAccess = event;
      continue;
    }
    if (actionType === "decline_trash") {
      pendingAccess = undefined;
      continue;
    }
    if (actionType !== "steal_agenda" && actionType !== "trash_accessed_card")
      continue;
    if (!pendingAccess || !accessOutcomeMatches(pendingAccess, event)) continue;

    const accessPayload = pendingAccess.publicPayload ?? {};
    const accessIndex = numberValue(accessPayload.accessIndex);
    const effectiveAccessCount = positiveIntegerValue(
      accessPayload.effectiveAccessCount,
    );
    const number =
      accessIndex !== undefined && accessIndex >= 0
        ? Math.floor(accessIndex) + 1
        : 1;
    const serverLabel = stringValue(accessPayload.serverLabel);
    accessContextByOutcomeEventId[event.eventId] = {
      number,
      total: Math.max(number, effectiveAccessCount ?? number),
      ...(serverLabel ? { serverLabel } : {}),
    };
    if (!hasAccessInstalledTrashResult(accessPayload))
      suppressedAccessEventIds.add(pendingAccess.eventId);
    pendingAccess = undefined;
  }

  return { suppressedAccessEventIds, accessContextByOutcomeEventId };
}

function accessOutcomeMatches(
  accessEvent: PublicGameEvent,
  outcomeEvent: PublicGameEvent,
): boolean {
  const access = accessEvent.publicPayload ?? {};
  const outcome = outcomeEvent.publicPayload ?? {};
  const accessBreachId = stringValue(access.breachId);
  const outcomeBreachId = stringValue(outcome.breachId);
  if (
    accessBreachId !== undefined &&
    outcomeBreachId !== undefined &&
    accessBreachId !== outcomeBreachId
  )
    return false;
  const accessIndex = numberValue(access.accessIndex);
  const outcomeIndex = numberValue(outcome.accessIndex);
  if (
    accessIndex !== undefined &&
    outcomeIndex !== undefined &&
    accessIndex !== outcomeIndex
  )
    return false;
  const accessCardDefinitionId = cardDefinitionIdValue(access.cardDefinitionId);
  const outcomeCardDefinitionId = cardDefinitionIdValue(
    outcome.cardDefinitionId,
  );
  return !(
    accessCardDefinitionId !== undefined &&
    outcomeCardDefinitionId !== undefined &&
    accessCardDefinitionId !== outcomeCardDefinitionId
  );
}

export function shouldSuppressChronicleEventItem(
  event: PublicGameEvent,
  projectionSuppressedEventIds: ReadonlySet<MatchEventId> = EMPTY_EVENT_ID_SET,
): boolean {
  const payload = event.publicPayload ?? {};
  if (isCardDefinitionId(payload.discardPriceHqSource))
    return projectionSuppressedEventIds.has(event.eventId);
  if (payload.hiddenResourcePostMeatDamageDecision === "apply") return false;
  // HQ identities stay actor-only, but these dedicated Engine receipts contain
  // only public counts and the printed event source.
  if (
    isCardDefinitionId(payload.hqOperationReviewSource) ||
    (isCardDefinitionId(payload.rootSupportSourceDefinitionId) &&
      typeof payload.rootSupportStatus === "string")
  )
    return false;
  if (isCardDefinitionId(payload.criticalPathSourceDefinitionId)) return false;
  if (isCardDefinitionId(payload.multicompileSourceDefinitionId))
    return (
      payload.multicompileStatus === "planning" ||
      payload.multicompileStatus === "settling"
    );
  if (isCardDefinitionId(payload.namedIceRezResolvedSourceDefinitionId))
    return false;
  if (typeof payload.runnerTrashRewardCreditsGained === "number") return false;
  if (
    typeof payload.runnerBadPublicityResponseOffered === "number" ||
    typeof payload.runnerBadPublicityApplied === "number" ||
    isCardDefinitionId(payload.badPublicityResponseRezDefinitionId) ||
    isCardDefinitionId(payload.badPublicityPreventionDefinitionId)
  )
    return false;
  if (
    payload.paidBreakerReactionWindow === true ||
    payload.paidBreakerReactionDeclined === true ||
    payload.paidBreakerCountertracePlayed === true ||
    payload.paidBreakerCountertraceSettled === true ||
    payload.paidBreakerCountertraceCleanupSourceDefinitionId !== undefined
  )
    return false;

  if (typeof payload.territoryUpkeepResult === "string") return false;
  if (projectionSuppressedEventIds.has(event.eventId)) return true;
  if (
    payload.startOfRunRedirectDecision === "apply" ||
    payload.startOfRunRedirectDecision === "pass"
  )
    return false;
  if (
    resolvedEffectsFromPayload(payload.resolvedEffects).some(
      (effect) =>
        effect.kind === "counter_change" &&
        (effect.reason === "installed_breaker_counter_choice" ||
          effect.reason === "installed_breaker_counter_result"),
    )
  )
    return true;
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (
    payload.subroutineModeChoiceOpened === true ||
    payload.hiddenZoneAction === "expose_installed_card_finish" ||
    payload.hiddenZoneAction === "p3_37_look_top_stack_take_matching" ||
    payload.hiddenZoneAction === "stack_inspection_remainder" ||
    payload.nextApproachRezDiscountChanges !== undefined ||
    payload.iceMeasurementChanges !== undefined ||
    payload.programReserveChanges !== undefined ||
    payload.maintenanceCompletionChanges !== undefined ||
    payload.iceReserveChanges !== undefined ||
    payload.strengthCounterTransferStage !== undefined ||
    payload.strengthCounterSelfTrashed === true ||
    isAccessInstalledTrashPayload(payload) ||
    payload.corpRdReorderDrawResolved === true ||
    payload.corpRdReorderDrawPending === true ||
    payload.creditAccessReplacementChoiceOpened === true ||
    payload.creditAccessReplacementDeclined === true ||
    (payload.accessReplacement === "optional_runner_gain_credits" &&
      payload.accessSkipped === true) ||
    payload.traceBoostDecision !== undefined ||
    payload.traceBoostOfferedSourceDefinitionId !== undefined ||
    payload.hostedCreditWithdrawal !== undefined ||
    payload.optionalTraceOffered === true ||
    payload.optionalTraceDecision === "trace" ||
    payload.optionalTraceDecision === "decline" ||
    (isCardDefinitionId(payload.traceLinkPaymentSourceDefinitionId) &&
      (payload.traceLinkPaymentChoiceOpened === true ||
        typeof payload.traceLinkPaymentAmount === "number")) ||
    typeof payload.traceLinkCreditPayments === "string" ||
    typeof payload.upgradeBuildStatus === "string" ||
    typeof payload.upgradeExchangeStatus === "string" ||
    typeof payload.scoreBuildStatus === "string" ||
    payload.normalAdvanceOpenedSourceDefinitionId !== undefined ||
    payload.normalAdvanceOutcomes !== undefined ||
    payload.tagCreditOpenedSourceDefinitionId !== undefined ||
    payload.tagCreditStatus !== undefined ||
    payload.normalMaintenanceDrawOpenedSourceDefinitionId !== undefined ||
    payload.normalMaintenanceDrawStatus !== undefined ||
    payload.normalMaintenanceRunSourceDefinitionId !== undefined ||
    payload.normalMaintenanceWearAccepted !== undefined ||
    payload.runTagReceiptRemovalAccepted !== undefined ||
    payload.runnerInstallationDrawOpenedSourceDefinitionId !== undefined ||
    payload.runnerInstallationDrawStatus !== undefined ||
    payload.firstDamageDrawOpenedSourceDefinitionId !== undefined ||
    payload.firstDamageDrawStatus !== undefined ||
    payload.handDiscardStatus !== undefined ||
    (payload.crashEverettDisposition !== undefined &&
      payload.discardZone === "heap" &&
      payload.drawReplacementSourceDefinitionId !== undefined) ||
    payload.corpDiscardSelectionStarted === true ||
    payload.hiddenZoneAction === "draw_discard" ||
    payload.tagRemovalStatus !== undefined ||
    payload.gripHardwareRevealStatus !== undefined ||
    payload.preventionRunEndSourceDefinitionId !== undefined ||
    payload.freeMaintenanceOpened === true ||
    typeof payload.freeMaintenanceResolved === "boolean" ||
    typeof payload.iceEncounterSubtypeRolled === "string" ||
    payload.convertedIceSubtypeApplied === true ||
    payload.selectedIceKeywordApplied === true ||
    payload.runnerTemporaryConnectionInstallResolved === true ||
    typeof payload.runnerTemporaryConnectionReturnsJson === "string" ||
    payload.runnerRecombinedInstallResolved === true ||
    payload.runnerLastCorpScorePayout === true ||
    payload.badPublicityTradeResolved === true ||
    typeof payload.runnerEndProgramRollReceiptsJson === "string" ||
    payload.runnerEndProgramReturned === true ||
    typeof payload.runnerHardwareReserveRollSourceDefinitionId === "number" ||
    typeof payload.runnerCentralRunCreditBanksPaidJson === "string" ||
    typeof payload.runnerCentralRunCreditBanksExpiredJson === "string" ||
    payload.concealedRunnerResourceExposed === true ||
    payload.scopedFortExposureResolved === true ||
    payload.runStartSelfIceMoved === true ||
    typeof payload.installedIceSwapSourceDefinitionId === "number" ||
    typeof payload.installedIceSwapRezDefinitionId === "number" ||
    typeof payload.printedFortAdvanceResolved === "boolean" ||
    typeof payload.fullyBrokenIcePassCreditsGained === "number" ||
    payload.paidFortIceStrengthResolved === true ||
    payload.runnerHardwareInstallGrantBought === true ||
    payload.runnerHardwareInstallGrantSpent === true ||
    payload.hardwareInstallBundleStatus !== undefined ||
    payload.hardwareInstallDiscountAmount !== undefined ||
    payload.drawInstallStatus !== undefined ||
    payload.tagTollOpenedDefinitionId !== undefined ||
    payload.tagTollStatus !== undefined ||
    payload.storedAccessLimitSourceDefinitionId !== undefined ||
    payload.corpRootToHqOpenedDefinitionId !== undefined ||
    typeof payload.corpRootToHqReturned === "boolean" ||
    typeof payload.encounterAgendaSubroutineCount === "number" ||
    typeof payload.encounterInstalledCardValue === "number" ||
    payload.encounterAugmentationOpened === true ||
    typeof payload.encounterAugmentationAccepted === "boolean" ||
    payload.fortRunWindowAbility === "boost_other_fort_ice_at_run_start" ||
    payload.fortRunWindowAbility ===
      "move_rezzed_ice_from_other_fort_to_outermost_at_run_start" ||
    payload.fortRunWindowAbility ===
      "swap_rezzed_ice_between_forts_at_run_start" ||
    payload.runStartIceSwapDecision === "offered" ||
    payload.runStartIceSwapDecision === "declined" ||
    payload.runStartStrengthDecision === "offered" ||
    payload.runStartStrengthDecision === "declined" ||
    payload.runStartIceMoveDecision === "offered" ||
    payload.runStartIceMoveDecision === "declined"
  )
    return false;
  if (
    typeof payload.runnerEndRunPairReceipt === "string" ||
    payload.runnerEndRunPairCompleted === true ||
    payload.accessedIceInstallation !== undefined ||
    payload.strengthMarkerCentralRun !== undefined ||
    payload.resourceSacrificeRemoteRun !== undefined ||
    typeof payload.counterSabotageStep === "string" ||
    typeof payload.automaticDamagePrevention === "string" ||
    typeof payload.deckHostSourceDefinitionId === "number" ||
    typeof payload.deckHostSwitchOpenedDefinitionId === "number" ||
    typeof payload.deckHostDeparturesJson === "string" ||
    typeof payload.tagShieldWindowDefinitionId === "number" ||
    typeof payload.tagShieldDefinitionId === "number" ||
    typeof payload.damagePreventionCostSourceDefinitionId === "number" ||
    typeof payload.runnerHeapTopPlayGrantDefinitionId === "number" ||
    typeof payload.scoredRunStartTollStatus === "string" ||
    typeof payload.corpHardwareDamageStage === "string" ||
    typeof payload.runnerRunQuotaStage === "string" ||
    typeof payload.corpRunStartCounterRezCredits === "number"
  )
    return false;
  if (
    (payload.imminentEventType === "runner_installed_trash" ||
      (payload.imminentEventType === "damage" &&
        typeof payload.damagePreventionSourceDefinitionIds === "string" &&
        payload.damagePreventionSourceDefinitionIds.length > 0)) &&
    (payload.eventModificationWindowOpened === true ||
      typeof payload.eventModificationDecision === "string")
  )
    return false;
  if (
    typeof payload.eventModificationDecision === "string" &&
    ((payload.imminentEventType === "damage" &&
      payload.damageResolved === true) ||
      payload.imminentEventType === "add_tag")
  )
    return false;
  // Generic continuation events can carry the only public reserve receipt.
  if (
    isCardDefinitionId(payload.counterReserveEncounterDefinitionId) ||
    isCardDefinitionId(payload.counterReserveDecayDefinitionId)
  )
    return false;
  if (typeof payload.runRepaymentCreditsDue === "number") return false;
  if (payload.accessReplacementDecision === "offered") return true;
  if (
    payload.accessReplacement === "private_look" &&
    payload.hiddenZoneAction === "p3_33_private_look" &&
    actionType === "activated_card_ability" &&
    positiveIntegerValue(payload.privateLookCount) !== undefined
  )
    return true;
  if (
    actionType === "decline_trash" &&
    typeof payload.agendaVoluntaryDeclineSourceDefinitionId === "number"
  )
    return false;
  if (actionType === "decline_rez" || actionType === "decline_trash")
    return !payload.counterMutations?.some(
      (mutation) => mutation.counterType === "bug",
    );
  if (actionType === "jack_out")
    return payload.runnerCostPenaltySupportWindowOpened === true;
  if (isSocialEngineeringHiddenAmountSelectionEvent(event)) return true;
  if (
    actionType === "resolve_choice" &&
    stringValue(payload.hiddenZoneAction) === "p3_33_private_look"
  ) {
    if (payload.privateLookZone === "runner_stack")
      return (
        cardDefinitionIdValue(payload.knownRunnerStackTopDefinitionId) ===
        undefined
      );
    return payload.accessReplacement !== "private_look";
  }
  if (actionType === "resolve_choice") {
    // The chosen card remains private; only the paid cost and public counter
    // placement are shown. Do not hide this outcome as a generic choice.
    if (payload.corpStartOverloadAdvancePaid === true) return false;
    if (
      typeof payload.runnerConnectionProgrammeDefinitionId === "number" &&
      (typeof payload.runnerConnectionUpkeepMode === "string" ||
        typeof payload.runnerConnectionUpkeepIncome === "number")
    )
      return false;
    if (typeof payload.selectiveVirusRemovalStage === "string") return false;
    if (typeof payload.iceTrashAttemptResult === "string") return false;
    if (typeof payload.scoredAgendaHostedOperationStage === "string")
      return false;
    if (
      typeof payload.licenseBreakerTrashDecision === "string" ||
      typeof payload.licenseFreeHardwareInstallDecision === "string"
    )
      return false;
    if (
      typeof payload.licenseRunnerDrawStage === "string" ||
      typeof payload.licenseArchivesShuffleStage === "string"
    )
      return false;
    if (typeof payload.runnerRdInspectionDecision === "string") return false;
    if (payload.hiddenZoneAction === "runner_start_private_inspection")
      return (
        payload.runnerInspectionZone !== "stack" &&
        payload.runnerInspectionZone !== "rd" &&
        payload.runnerInspectionStatus !== "shown"
      );
    if (corpDrawPublicProgress(payload)) return false;
    if (
      payload.orderedHqOnRdStatus === "placed" ||
      payload.runnerPublicZoneResult
    )
      return false;
    if (
      typeof payload.traceStartLinkAmount === "number" ||
      payload.traceStartReactionPassed === true ||
      payload.traceResolvedBeforePayments === true ||
      typeof payload.subroutineModeSelected === "string" ||
      typeof payload.payOrEndRunSubroutinePayment === "number" ||
      payload.rezSubtypeChosen === true ||
      payload.rezSubtypeChoiceOpened === true ||
      typeof payload.runStartExposePaid === "boolean" ||
      typeof payload.accessRecoveryUsed === "boolean" ||
      payload.accessRecoverySelectionStarted === true ||
      payload.hiddenZoneAction === "archives_bottom" ||
      payload.runStartExposeChoice === true ||
      typeof payload.conditionalAccessBonusApplied === "boolean" ||
      payload.creditGainReplacement !== undefined ||
      payload.flatlineReplacementAbility === "installed_flatline_prevention"
    )
      return false;
    if (payload.classicIndiscriminateResponseTeam === true) return false;
    const item = formatChronicleEvent(event, "runner");
    if (item.title.includes("eine Entscheidung beantwortet")) return true;
  }
  if (actionType !== "continue_run" || payload.encounterContinue !== true)
    return false;
  if (
    payloadAbilityId(payload) === "rio_de_janeiro_passed_ice" &&
    typeof payload.rioRunEnded === "boolean"
  )
    return false;
  return resolvedEffectsFromPayload(payload.resolvedEffects).some(
    (effect) => stringValue(effect.kind) === "resolve_subroutine",
  );
}

export function isSocialEngineeringHiddenAmountSelectionEvent(
  event: PublicGameEvent,
): boolean {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (
    actionType !== "resolve_choice" ||
    cardDefinitionIdValue(payload.sourceDefinitionId) !==
      SOCIAL_ENGINEERING_ID ||
    payload.hiddenZoneBarrier !== true
  )
    return false;
  return (
    payloadNumberValue(payload, "secretHiddenAmountRevealed") === undefined &&
    payloadNumberValue(payload, "secretGuessAmount") === undefined &&
    payloadBooleanValue(payload, "secretSpendGuessRunGuessCorrect") ===
      undefined &&
    payloadBooleanValue(payload, "socialEngineeringGuessCorrect") ===
      undefined &&
    payloadBooleanValue(payload, "autoPassChosenIce") !== true &&
    payload.socialEngineeringRun !== true
  );
}

function chronicleEndedSide(
  event: PublicGameEvent,
  actionType: string,
  actor: Side,
): Side | undefined {
  if (event.publicPayload.runnerEndRunPairTurnClosed === true) return "runner";
  if (event.publicPayload.runnerEndRunPairReceipt === "paid") return;
  return actionType === "end_turn" ? actor : undefined;
}

export function chronicleTurnNumberByEventId(
  events: PublicGameEvent[],
): Record<MatchEventId, number> {
  const numbers: Record<MatchEventId, number> = {};
  let activeSide: Side = "corp";
  let activeTurnNumber = 1;
  let justEndedTurn: { side: Side; turnNumber: number } | null = null;

  for (const event of events) {
    const actionType =
      stringValue(event.publicPayload.actionType) ?? event.type;
    const actor = sideValue(event.publicPayload.actor);
    if (!actor) continue;

    if (
      justEndedTurn &&
      actor === justEndedTurn.side &&
      isDiscardPhaseResolution(event)
    ) {
      numbers[event.eventId] = justEndedTurn.turnNumber;
      continue;
    }
    justEndedTurn = null;

    if (actionType === "mandatory_draw" && actor === "corp") {
      if (activeSide !== "corp") {
        activeSide = "corp";
        activeTurnNumber += 1;
      }
      numbers[event.eventId] = activeTurnNumber;
      continue;
    }

    numbers[event.eventId] = activeTurnNumber;

    const ending: Side | undefined = chronicleEndedSide(
      event,
      actionType,
      actor,
    );
    if (ending) {
      if (activeSide !== ending) activeSide = ending;
      justEndedTurn = { side: ending, turnNumber: activeTurnNumber };
      activeSide = ending === "corp" ? "runner" : "corp";
      activeTurnNumber += 1;
    }
  }

  return numbers;
}

export function chronicleTurnSideByEventId(
  events: PublicGameEvent[],
): Record<MatchEventId, Side> {
  const sides: Record<MatchEventId, Side> = {};
  let activeSide: Side = "corp";
  let justEndedTurn: { side: Side } | null = null;

  for (const event of events) {
    const actionType =
      stringValue(event.publicPayload.actionType) ?? event.type;
    const actor = sideValue(event.publicPayload.actor);
    if (!actor) continue;

    if (
      justEndedTurn &&
      actor === justEndedTurn.side &&
      isDiscardPhaseResolution(event)
    ) {
      sides[event.eventId] = justEndedTurn.side;
      continue;
    }
    justEndedTurn = null;

    if (actionType === "mandatory_draw" && actor === "corp") {
      activeSide = "corp";
      sides[event.eventId] = activeSide;
      continue;
    }

    const ending = chronicleEndedSide(event, actionType, actor);
    if (ending && activeSide !== ending) activeSide = ending;
    sides[event.eventId] = activeSide;

    if (ending) {
      justEndedTurn = { side: ending };
      activeSide = ending === "corp" ? "runner" : "corp";
    }
  }

  return sides;
}

export function chronicleActionUseByEventId(
  events: PublicGameEvent[],
  translate?: ChronicleTranslate,
): Record<MatchEventId, ChronicleActionUse> {
  const spentBySide: Partial<Record<Side, number>> = {};
  const result: Record<MatchEventId, ChronicleActionUse> = {};

  for (const event of events) {
    const payload = event.publicPayload ?? {};
    const actionType = stringValue(payload.actionType) ?? event.type;
    const actor = sideValue(payload.actor);
    if (!actor) continue;

    const clicks = positiveIntegerValue(payload.actionCostClicks);
    if (clicks !== undefined) {
      const runningStart = (spentBySide[actor] ?? 0) + 1;
      const payloadStart = positiveIntegerValue(payload.turnActionOrdinalStart);
      const start = Math.max(runningStart, payloadStart ?? 0);
      const payloadEnd = positiveIntegerValue(payload.turnActionOrdinalEnd);
      const end = Math.max(start + clicks - 1, payloadEnd ?? 0);
      result[event.eventId] = formatActionUse(clicks, start, end, translate);
      spentBySide[actor] = end;
    }

    const ending = chronicleEndedSide(event, actionType, actor);
    if (ending) spentBySide[ending] = 0;
  }

  return result;
}

export function chronicleEventProjectionPlan(
  events: PublicGameEvent[],
  translate?: ChronicleTranslate,
): ChronicleEventProjectionPlan {
  const actionUseByEventId = chronicleActionUseByEventId(events, translate);
  const pendingSingleExposeActivations = new Map<string, PublicGameEvent[]>();
  const { eventOverridesById, supersededByEventId } =
    chronicleChoiceProgressProjection(events);
  const suppressedEventIds = new Set<MatchEventId>();

  for (const [index, event] of events.entries()) {
    const previous = events[index - 1];
    const reviewOpening = events[index - 2];
    if (
      reviewOpening &&
      previous &&
      isCompletedDiscardPriceHqReview(reviewOpening, previous, event)
    ) {
      suppressedEventIds.add(reviewOpening.eventId);
      suppressedEventIds.add(previous.eventId);
      const actionUse = actionUseByEventId[reviewOpening.eventId];
      if (actionUse) actionUseByEventId[event.eventId] = actionUse;
    }
    if (
      previous &&
      (supersededByEventId[previous.eventId] === event.eventId ||
        isSupersededDrawInstallProgress(previous, event))
    ) {
      suppressedEventIds.add(previous.eventId);
      const actionUse = actionUseByEventId[previous.eventId];
      if (actionUse) actionUseByEventId[event.eventId] = actionUse;
    }

    const activationKey = singleCardExposeSourceKey(
      event,
      "activated_card_ability",
      "expose_installed_card_choice",
    );
    if (activationKey) {
      const pending = pendingSingleExposeActivations.get(activationKey) ?? [];
      pending.push(event);
      pendingSingleExposeActivations.set(activationKey, pending);
      continue;
    }

    const resultKey = singleCardExposeSourceKey(
      event,
      "resolve_choice",
      "expose_installed_card_review",
    );
    if (!resultKey || event.publicPayload.publicRevealKind !== "expose") {
      continue;
    }
    const pending = pendingSingleExposeActivations.get(resultKey);
    const activation = pending?.pop();
    if (!activation) continue;
    const actionUse = actionUseByEventId[activation.eventId];
    if (!actionUse) continue;
    suppressedEventIds.add(activation.eventId);
    actionUseByEventId[event.eventId] = actionUse;
  }

  return { suppressedEventIds, actionUseByEventId, eventOverridesById };
}

function isSupersededDrawInstallProgress(
  previous: PublicGameEvent,
  result: PublicGameEvent,
): boolean {
  const progress = previous.publicPayload;
  const outcome = result.publicPayload;
  return (
    progress.drawInstallFromSearch !== true &&
    (progress.drawInstallStatus === "offered" ||
      progress.drawInstallStatus === "installing") &&
    (outcome.drawInstallStatus === "installing" ||
      outcome.drawInstallStatus === "installed" ||
      outcome.drawInstallStatus === "declined") &&
    progress.actor === "runner" &&
    outcome.actor === "runner" &&
    result.eventId === previous.eventId + 1 &&
    result.stateVersionBefore === previous.stateVersionAfter &&
    result.turnSerial === previous.turnSerial &&
    isCardDefinitionId(progress.drawInstallSourceDefinitionId) &&
    progress.drawInstallSourceDefinitionId ===
      outcome.drawInstallSourceDefinitionId &&
    typeof progress.drawInstallDrawnCount === "number" &&
    Number.isSafeInteger(progress.drawInstallDrawnCount) &&
    progress.drawInstallDrawnCount >= 0 &&
    progress.drawInstallDrawnCount === outcome.drawInstallDrawnCount &&
    progress.drawTaxDecision === undefined &&
    progress.rezCostPaid === undefined &&
    progress.crashEverettChoiceOpened !== true &&
    progress.crashEverettDisposition === undefined &&
    (progress.normalCreditsSpent === undefined ||
      progress.normalCreditsSpent === 0) &&
    (progress.resolvedEffects?.length ?? 0) === 0 &&
    (progress.creditChanges?.length ?? 0) === 0
  );
}

function singleCardExposeSourceKey(
  event: PublicGameEvent,
  expectedActionType: string,
  expectedHiddenZoneAction: string,
): string | undefined {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const actor = sideValue(payload.actor);
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  if (
    actionType !== expectedActionType ||
    actor !== "runner" ||
    payload.hiddenZoneBarrier !== true ||
    stringValue(payload.hiddenZoneAction) !== expectedHiddenZoneAction ||
    !sourceDefinitionId
  ) {
    return undefined;
  }
  return `${actor}:${sourceDefinitionId}`;
}
