import {
  isCardDefinitionId,
  isMatchEventId,
  isRunId,
  isTraceId,
  isPublicResolvedGameEffectId,
  type AiPublicEvent,
  type PublicResolvedGameEffect,
  type Side,
} from "@netgrid/shared";
import {
  sanitizeAllowedPrimitiveRecord,
  isExistingRunServerId,
  isNonNegativeSafeInteger,
  isPositiveSafeInteger,
  isPlainObjectRecord,
  sanitizeStringArray,
  sanitizeNumberRecord,
} from "./values";
import { sanitizeResolvedGameEffect } from "./resolved-effect";

const PUBLIC_PAYLOAD_PRIMITIVE_KEYS = new Set<string>([
  "result",
  "encounterContinue",
  "encounterWillEndRun",
  "passedIcePosition",
  "actor",
  "side",
  "actionType",
  "label",
  "publicLabel",
  "title",
  "cardTitle",
  "cardDefinitionId",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "sourceTitle",
  "targetCardDefinitionId",
  "targetIceDefinitionId",
  "trashedCardDefinitionId",
  "installedProgramDefinitionId",
  "returnedCardDefinitionId",
  "hostDefinitionId",
  "serverId",
  "attackedServerId",
  "targetServerId",
  "sourceServerId",
  "server",
  "serverLabel",
  "targetServerLabel",
  "installPlacement",
  "iceIndex",
  "movedIceCount",
  "reorderedIceCount",
  "installedIceCount",
  "replacedRootIndices",
  "rootReplacementSingleMainSlot",
  "targetVisibility",
  "choiceVisibility",
  "redactedKind",
  "hiddenResourceSlotId",
  "concealedRunnerResourceExposed",
  "hiddenRunnerResourceInstall",
  "hiddenRunnerResourceRevealed",
  "runnerCostPenaltySupportWindowOpened",
  "runnerCostPenaltySupportWindowId",
  "runnerCostPenaltySupportOriginalActionId",
  "hiddenZoneAction",
  "privateLookZone",
  "runnerPileShuffled",
  "runnerPileShuffleCount",
  "privateLookCount",
  "knownHqCardCount",
  "knownRndCardCount",
  "knownRndTopDefinitionId",
  "accessedCardPositionKey",
  "installedPositionKey",
  "accessedArea",
  "accessedIndex",
  "accessIndex",
  "baseAccessCount",
  "installedAccessBonus",
  "effectiveAccessCount",
  "stealCost",
  "stealAdditionalCost",
  "stealCostSourceDefinitionIds",
  "stealCostSourceTitles",
  "stealCostPersistedForCurrentAccess",
  "stealBlockedByCost",
  "exposedCardDefinitionId",
  "exposedServerId",
  "exposedServerLabel",
  "exposedArea",
  "exposedIndex",
  "exposedPositionKey",
  "exposedPositionKeys",
  "exposedServerIds",
  "exposedServerLabels",
  "revealedCount",
  "publicRevealDefinitionIds",
  "agendaStoredInHq",
  "storedAgendaDefinitionId",
  "discardResolved",
  "revealKind",
  "abilityFamily",
  "abilityId",
  "effectKind",
  "hiddenZoneBarrier",
  "damageType",
  "damageResolved",
  "traceStarted",
  "traceId",
  "traceSourceRunId",
  "traceSourceCardInstanceId",
  "traceSourceSubroutineIndex",
  "traceSuccessful",
  "choiceId",
  "traceStep",
  "corpBid",
  "traceLimit",
  "effectiveTraceLimit",
  "traceValue",
  "runnerLink",
  "successful",
  "setupStatus",
  "agendaPointsToWin",
  "corpMandatoryDraw",
  "corpMandatoryDrawCompleted",
  "corpRootToHqReturned",
  "corpRootToHqTargetDefinitionId",
  "corpPostPassIceAbility",
  "returnedToHq",
  "returnedCardDefinitionId",
  "corpMandatoryCardCount",
  "corpMandatoryAdditionalCardCount",
  "corpMandatoryTotalBaseDrawCount",
  "corpMandatoryAgendaCardCount",
  "corpMandatoryOptionalAgendaCardCount",
  "corpMandatorySkivvissCardCount",
  "corpMandatoryAdditionalSourceCount",
  "corpMandatoryAdditionalSourceDefinitionIds",
  "amount",
  "gainedActions",
  "gainedCredits",
  "cardImplementationAdvancementCounterCost",
  "gainCreditsAmount",
  "damageAmount",
  "baseDamageAmount",
  "preventedAmount",
  "finalAmount",
  "removedTags",
  "tagsAdded",
  "runnerTagsAfter",
  "drawTaxSourceCount",
  "drawTaxDecision",
  "drawTaxProjectedCreditsPaid",
  "drawTaxProjectedTagsAdded",
  "drawTaxCreditsPaid",
  "drawTaxTagsAdded",
  "runnerDrawTaxSourceCount",
  "citySurveillanceDrawDecision",
  "citySurveillanceProjectedCreditsPaid",
  "citySurveillanceProjectedTagsAdded",
  "citySurveillanceCreditsPaid",
  "citySurveillanceTagsAdded",
  "ambushPaymentChoiceOpened",
  "ambushPaymentAmount",
  "addedCounterAmount",
  "removedCounterAmount",
  "remainingCounters",
  "preservedCounterAmount",
  "remainingVirusCounters",
  "recurringCreditsLoaded",
  "paidCredits",
  "rezCostPaid",
  "trashCostPaid",
  "agendaPointCost",
  "agendaPointCostPaid",
  "accessTrashBaseCost",
  "accessTrashCostModifier",
  "accessTrashTotalCost",
  "scatterShotRecurringCreditsAvailable",
  "scatterShotRecurringCreditsSpent",
  "poltergeistRecurringCreditsAvailable",
  "poltergeistRecurringCreditsSpent",
  "runnerCreditsSpent",
  "temporaryCreditsProvided",
  "temporaryCreditsSpent",
  "temporaryCreditsRemaining",
  "corpCreditsAfter",
  "runnerCreditsAfter",
  "randomRoll",
  "dieRoll",
  "randomBreakOutcomeKind",
  "randomBreakOutcomeRoll",
  "randomBreakOutcomeSuccess",
  "randomBreakOutcomeDamageAmount",
  "randomCounterAfter",
  "returnedCount",
]);

const PUBLIC_PAYLOAD_STRING_ARRAY_KEYS = new Set([
  "cardDefinitionIds",
  "targetCardDefinitionIds",
  "returnedCardDefinitionIds",
  "revealedCardDefinitionIds",
  "exposedCardDefinitionIds",
]);

const PUBLIC_AMOUNT_KEYS = new Set([
  "amount",
  "gainedActions",
  "gainedCredits",
  "gainCreditsAmount",
  "damageAmount",
  "baseDamageAmount",
  "preventedAmount",
  "finalAmount",
  "removedTags",
  "tagsAdded",
  "runnerTagsAfter",
  "drawTaxSourceCount",
  "drawTaxProjectedCreditsPaid",
  "drawTaxProjectedTagsAdded",
  "drawTaxCreditsPaid",
  "drawTaxTagsAdded",
  "runnerDrawTaxSourceCount",
  "citySurveillanceProjectedCreditsPaid",
  "citySurveillanceProjectedTagsAdded",
  "citySurveillanceCreditsPaid",
  "citySurveillanceTagsAdded",
  "addedCounterAmount",
  "removedCounterAmount",
  "remainingCounters",
  "preservedCounterAmount",
  "remainingVirusCounters",
  "recurringCreditsLoaded",
  "paidCredits",
  "rezCostPaid",
  "trashCostPaid",
  "agendaPointCost",
  "agendaPointCostPaid",
  "temporaryCreditsProvided",
  "temporaryCreditsSpent",
  "temporaryCreditsRemaining",
  "corpCreditsAfter",
  "runnerCreditsAfter",
  "randomRoll",
  "dieRoll",
  "randomCounterAfter",
  "returnedCount",
]);

const PUBLIC_TARGET_KEYS = new Set([
  "sourceDefinitionId",
  "cardDefinitionId",
  "targetCardDefinitionId",
  "targetIceDefinitionId",
  "trashedCardDefinitionId",
  "installedProgramDefinitionId",
  "returnedCardDefinitionId",
  "hostDefinitionId",
  "scoredFromServerId",
  "serverLabel",
  "targetServerLabel",
  "targetVisibility",
  "choiceVisibility",
  "redactedKind",
]);

const PUBLIC_BASELINE_KEYS = new Set([
  "rulesVersion",
  "engineSchemaVersion",
  "playerViewSchemaVersion",
  "aiControllerSchemaVersion",
  "simulationSchemaVersion",
  "multiplayerSchemaVersion",
  "cardTextSnapshotId",
  "cardTextSource",
  "cardImplementationVersion",
  "deviationRegistryVersion",
]);

const PUBLIC_DECK_METADATA_KEYS = new Set([
  "side",
  "identityCardId",
  "formatProfileId",
  "cardPoolSnapshotId",
]);

export function sanitizePublicGameEvent(
  event: AiPublicEvent,
  side: Side,
): AiPublicEvent {
  if (!isMatchEventId(event.eventId)) {
    throw new Error("invalid_public_game_event_id");
  }
  return {
    eventId: event.eventId,
    type: event.type,
    stateVersionBefore: event.stateVersionBefore,
    stateVersionAfter: event.stateVersionAfter,
    ...(Number.isSafeInteger(event.turnSerial) && (event.turnSerial ?? -1) >= 0
      ? { turnSerial: event.turnSerial }
      : {}),
    ...(event.visibilityClass
      ? { visibilityClass: event.visibilityClass }
      : {}),
    publicPayload: sanitizePublicPayload(event.publicPayload, side),
  };
}

function sanitizePublicPayload(
  payload: Record<string, unknown>,
  side: Side,
): Record<string, unknown> {
  const result: Record<string, unknown> = sanitizeAllowedPrimitiveRecord(
    payload,
    PUBLIC_PAYLOAD_PRIMITIVE_KEYS,
  );
  // The completed Trace and a simultaneous run-end effect can have different
  // sources. Corp Defense consumes only the public opening receipt, not the
  // generic event source or later trash/protection details.
  const traceHardware = payload.traceHardware;
  if (
    side === "corp" &&
    isPlainObjectRecord(traceHardware) &&
    traceHardware.step === "choose" &&
    isTraceId(traceHardware.traceId) &&
    isRunId(traceHardware.runId) &&
    isExistingRunServerId(traceHardware.serverId) &&
    isNonNegativeSafeInteger(traceHardware.subroutineIndex) &&
    isCardDefinitionId(traceHardware.sourceDefinitionId) &&
    isPositiveSafeInteger(traceHardware.printedDamageAmount)
  ) {
    result.traceHardware = {
      step: traceHardware.step,
      traceId: traceHardware.traceId,
      runId: traceHardware.runId,
      serverId: traceHardware.serverId,
      subroutineIndex: traceHardware.subroutineIndex,
      sourceDefinitionId: traceHardware.sourceDefinitionId,
      printedDamageAmount: traceHardware.printedDamageAmount,
    };
  }
  // The Runner's public pass opened the Corp's choice. Do not copy the
  // Runner's private options, selection, or hidden-resource identity.
  if (
    side === "corp" &&
    payload.actor === "runner" &&
    payload.actionType === "resolve_choice" &&
    payload.scoredAgendaFreeRezChoiceOpened === true
  )
    result.scoredAgendaFreeRezChoiceOpened = true;

  for (const key of [
    "corpHqCountBefore",
    "corpHqCountAfter",
    "corpRdDrawnToHqCount",
  ] as const) {
    const count = payload[key];
    if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0)
      result[key] = count;
  }
  if (payload.corpRdDrawOrderUnresolved === true)
    result.corpRdDrawOrderUnresolved = true;
  if (
    payload.hiddenZoneAction === "draw_discard" ||
    payload.hiddenZoneAction === "discard_gain_draw"
  ) {
    for (const key of ["movedCount", "corpDiscardCreditsGained"] as const) {
      const amount = payload[key];
      if (
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 0
      )
        throw Error("corp_discard_public_result_amount_invalid");
      result[key] = amount;
    }
    if (typeof payload.corpDiscardCreditGainPending !== "boolean")
      throw Error("corp_discard_public_result_pending_invalid");
    result.corpDiscardCreditGainPending = payload.corpDiscardCreditGainPending;
  }
  // The Engine projects this ordered definition list only for the Runner who
  // resolved the private look. Counts and numeric identity tokens survive DTO.
  const privateLookDefinitionsKey =
    side === "runner" &&
    payload.actor === "runner" &&
    payload.hiddenZoneAction === "p3_33_private_look"
      ? payload.privateLookZone === "hq"
        ? "knownHqDefinitionIds"
        : payload.privateLookZone === "rd"
          ? "knownRndDefinitionIds"
          : undefined
      : side === "corp" &&
          payload.actor === "corp" &&
          payload.hiddenZoneAction === "p3_33_private_look" &&
          payload.privateLookZone === "runner_grip"
        ? "knownRunnerGripDefinitionIds"
        : undefined;
  if (
    privateLookDefinitionsKey &&
    payload[privateLookDefinitionsKey] !== undefined
  ) {
    const ids = payload[privateLookDefinitionsKey];
    if (!Array.isArray(ids) || !ids.every(isCardDefinitionId))
      throw new Error("invalid_private_look_definition_ids");
    result[privateLookDefinitionsKey] = [...ids];
  }
  if (
    side === "runner" &&
    payload.actor === "runner" &&
    payload.hiddenZoneAction === "p3_33_private_look" &&
    payload.privateLookZone === "runner_stack" &&
    isCardDefinitionId(payload.knownRunnerStackTopDefinitionId)
  ) {
    result.knownRunnerStackTopDefinitionId =
      payload.knownRunnerStackTopDefinitionId;
  }
  for (const key of PUBLIC_PAYLOAD_STRING_ARRAY_KEYS) {
    const value = sanitizeStringArray(payload[key]);
    if (value) result[key] = value;
  }
  const replacement = payload.creditGainReplacement;
  if (
    replacement &&
    typeof replacement === "object" &&
    !Array.isArray(replacement)
  ) {
    const windows: Record<string, unknown> = {};
    for (const phase of ["opened", "resolved"] as const) {
      const fields = sanitizeAllowedPrimitiveRecord(
        (replacement as Record<string, unknown>)[phase],
        new Set([
          "choiceId",
          "reason",
          "serverId",
          "serverLabel",
          "requestedCredits",
          "sourceCardInstanceId",
          "sourceDefinitionId",
          ...(phase === "resolved"
            ? [
                "poolCredits",
                "redirectedCredits",
                "hostedCredits",
                "interceptedCredits",
                "targetCardInstanceId",
                "targetDefinitionId",
              ]
            : []),
        ]),
      );
      if (Object.keys(fields).length) windows[phase] = fields;
    }
    if (Object.keys(windows).length) result.creditGainReplacement = windows;
  }
  const amounts = sanitizeNumberRecord(payload.amounts, PUBLIC_AMOUNT_KEYS);
  if (amounts) result.amounts = amounts;
  const targets = sanitizeAllowedPrimitiveRecord(
    payload.targets,
    PUBLIC_TARGET_KEYS,
  );
  if (Object.keys(targets).length > 0) result.targets = targets;
  const visibility = sanitizePublicVisibility(payload.visibility);
  if (visibility) result.visibility = visibility;
  const baseline = sanitizeAllowedPrimitiveRecord(
    payload.baseline,
    PUBLIC_BASELINE_KEYS,
  );
  if (Object.keys(baseline).length > 0) result.baseline = baseline;
  const runnerDeck = sanitizeAllowedPrimitiveRecord(
    payload.runnerDeck,
    PUBLIC_DECK_METADATA_KEYS,
  );
  if (Object.keys(runnerDeck).length > 0) result.runnerDeck = runnerDeck;
  const corpDeck = sanitizeAllowedPrimitiveRecord(
    payload.corpDeck,
    PUBLIC_DECK_METADATA_KEYS,
  );
  if (Object.keys(corpDeck).length > 0) result.corpDeck = corpDeck;
  if (Array.isArray(payload.resolvedEffects)) {
    const resolvedEffects = payload.resolvedEffects
      .filter(
        (effect): effect is PublicResolvedGameEffect =>
          typeof effect === "object" &&
          effect !== null &&
          !Array.isArray(effect) &&
          (effect as Partial<PublicResolvedGameEffect>).visibility === "public",
      )
      .map((effect) => {
        if (!isPublicResolvedGameEffectId(effect.effectId))
          throw new Error("invalid_public_resolved_game_effect_id");
        return sanitizeResolvedGameEffect(effect);
      });
    if (resolvedEffects.length > 0) result.resolvedEffects = resolvedEffects;
  }
  return result;
}

function sanitizePublicVisibility(
  value: unknown,
): Record<string, string | boolean> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const raw = value as Record<string, unknown>;
  const result: Record<string, string | boolean> = {};
  if (typeof raw.class === "string") result.class = raw.class;
  if (typeof raw.hiddenZoneBarrier === "boolean")
    result.hiddenZoneBarrier = raw.hiddenZoneBarrier;
  if (typeof raw.redactedKind === "string")
    result.redactedKind = raw.redactedKind;
  return Object.keys(result).length > 0 ? result : undefined;
}
