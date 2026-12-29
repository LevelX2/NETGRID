import { reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";
import { rezzedCorpRootCardIds } from "../../ability-engine/card-implementation-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { damageExecutionBindingError } from "../damage/damage-execution-binding";
import { delayedAgendaAtSlot } from "../turn/delayed-agenda-access";
import {
  isCardDefinitionId,
  sameTurnStartTagRollBinding,
  isTraceId,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
  type PendingAddTagContinuation,
  type EventModificationWindow,
  type ImminentEvent,
  type PublicChroniclePart,
  type ChronicleReceipt,
  CHRONICLE_START_SLOTS,
  readPublicChroniclePart,
  type PublicTurnStartTagRollBinding,
  isChoiceSourceOf,
  bindChoiceSource,
} from "@netgrid/shared";
import { RUNNER_PROGRAM_TRASH_BEFORE_INSTALL_ABILITY_ID } from "../../mechanics/public-payload-schema";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import { dueCorpStartIceConvoy } from "../play/corp-start-ice-convoy";

// The action keeps a scalar payload. Only the four receipt fields enter the
// public event, as structured data for the transition's reference binding.
function traceLinkReceipts(
  encoded: unknown,
): NonNullable<PublicEventPayload["traceLinkCreditPayments"]> {
  if (typeof encoded !== "string") throw Error("trace_link_receipt_invalid");
  const entries: unknown = JSON.parse(encoded);
  if (!Array.isArray(entries) || !entries.length)
    throw Error("trace_link_receipt_invalid");
  return entries.map((entry: unknown) => {
    if (!entry || typeof entry !== "object")
      throw Error("trace_link_receipt_invalid");
    const { sourceCardInstanceId, sourceDefinitionId, amount, remaining } =
      entry as Record<string, unknown>;
    if (
      typeof sourceCardInstanceId !== "string" ||
      !isCardDefinitionId(sourceDefinitionId) ||
      typeof amount !== "number" ||
      typeof remaining !== "number"
    )
      throw Error("trace_link_receipt_invalid");
    return { sourceCardInstanceId, sourceDefinitionId, amount, remaining };
  });
}

export function applyPublicChoiceContext(
  state: GameState,
  legalAction: LegalAction,
  context: Record<string, unknown>,
): void {
  const startOrder = state.pendingChoice;
  if (isChoiceSourceOf(startOrder?.source, "scored_agenda.start_draw_choice")) {
    const quote = startOrder.corpStartDrawQuote;
    const id = quote?.sourceCardInstanceId;
    const card = id ? state.cardInstances[id] : undefined;
    if (
      !quote || !id || !card?.faceup ||
      startOrder.side !== "corp" || startOrder.visibility !== "public" ||
      startOrder.stateVersion !== state.stateVersion ||
      quote.observedAtStateVersion !== state.stateVersion ||
      startOrder.source !== bindChoiceSource("scored_agenda.start_draw_choice", {
        sourceCardId: id, stateVersion: state.stateVersion,
      }) ||
      card.zone.side !== "corp" || card.zone.zone !== "scoreArea" ||
      !state.corp.scoreArea.includes(id)
    )
      throw Error("public_scored_agenda_start_draw_binding_invalid");
    context.scoredAgendaStartDrawOpened = quote.franchiseCounters === undefined
      ? { sourceDefinitionId: card.definitionId, amount: quote.additionalDrawCount }
      : { sourceDefinitionId: card.definitionId, franchiseCounters: quote.franchiseCounters };
  }
  if (isChoiceSourceOf(startOrder?.source, "runner_start.order")) {
    if (
      startOrder.side !== "runner" ||
      startOrder.choiceId !== `runner_start_order_${state.stateVersion}` ||
      startOrder.stateVersion !== state.stateVersion ||
      startOrder.options.length < 2
    )
      throw Error("public_runner_start_order_binding_invalid");
    const installed = new Set(runnerInstalledCardIds(state));
    const visibleDefinitions: number[] = [];
    let hiddenSources = 0;
    for (const option of startOrder.options) {
      const value = option.value;
      const delayed =
        option.metadata?.runnerStartDelayedAgendaPoints !== undefined;
      const id = delayed ? delayedAgendaAtSlot(state, value) : value;
      const source =
        typeof id === "string" ? state.cardInstances[id] : undefined;
      if (
        typeof id !== "string" ||
        !source ||
        option.id !== "source_" + value ||
        (!delayed && !installed.has(id))
      )
        throw Error("public_runner_start_order_source_invalid");
      // A private delayed agenda or facedown resource never publishes its identity.
      if (source.faceup) visibleDefinitions.push(source.definitionId);
      else hiddenSources++;
    }
    context.runnerStartOrderOpened = true;
    context.turnStartOrderOpened = {
      side: "runner",
      stateVersion: startOrder.stateVersion,
    };
    context.runnerStartOrderSourceDefinitionIds = visibleDefinitions.join(",");
    context.runnerStartOrderHiddenSourceCount = hiddenSources;
  }
  if (isChoiceSourceOf(startOrder?.source, "corp_start.order")) {
    if (
      startOrder.side !== "corp" ||
      startOrder.source !==
        bindChoiceSource("corp_start.order", {
          stateVersion: state.stateVersion,
        }) ||
      startOrder.options.length < 2 ||
      startOrder.choiceId !== `corp_start_order_${state.stateVersion}` ||
      startOrder.stateVersion !== state.stateVersion
    )
      throw Error("public_corp_start_order_binding_invalid");
    const sources = startOrder.options.map((option) => {
      const id = typeof option.value === "string" ? option.value : undefined;
      const source = id ? state.cardInstances[id] : undefined;
      const zone = source?.zone;
      if (
        !id ||
        !source ||
        option.id !== "source_" + id ||
        zone?.side !== "corp" ||
        !(
          (zone.zone === "scoreArea" && state.corp.scoreArea.includes(id)) ||
          (zone.zone === "serverIce" && dueCorpStartIceConvoy(state, id)) ||
          (zone.zone === "serverRoot" &&
            source.rezzed &&
            state.corp.servers.some(
              (server) =>
                server.id === zone.serverId && server.root.includes(id),
            ))
        )
      )
        throw Error("public_corp_start_order_source_invalid");
      return {
        definitionId: source.definitionId,
        location: "serverId" in zone ? zone.serverId : "scoreArea",
      };
    });
    context.corpStartOrderSourceDefinitionIds = sources
      .map((source) => source.definitionId)
      .join(",");
    context.corpStartOrderSourceLocations = sources
      .map((source) => source.location)
      .join(",");
    context.turnStartOrderOpened = {
      side: "corp",
      stateVersion: startOrder.stateVersion,
    };
  }
  if (legalAction.type === "resolve_choice") {
    context.choiceKind = legalAction.payload?.choiceKind;
    if (legalAction.payload?.runnerProgramTrashBeforeInstall === true) {
      context.abilityId = RUNNER_PROGRAM_TRASH_BEFORE_INSTALL_ABILITY_ID;
      context.effectKind = "install_card";
      const cardId = legalAction.payload.cardId;
      if (
        legalAction.payload.installed === true &&
        typeof cardId === "string"
      ) {
        const host = state.cardInstances[cardId]?.hostedOn;
        if (host)
          context.hostDefinitionId = state.cardInstances[host]!.definitionId;
      }
      const installedProgramDefinitionId =
        typeof legalAction.payload.sourceDefinitionId === "number"
          ? legalAction.payload.sourceDefinitionId
          : undefined;
      if (installedProgramDefinitionId) {
        context.sourceDefinitionId = installedProgramDefinitionId;
        context.installedProgramDefinitionId = installedProgramDefinitionId;
      }
      for (const key of [
        "installed",
        "installCancelled",
        "installBlockedReason",
        "trashedCardDefinitionIds",
        "trashedCount",
        "memoryUsedAfter",
        "memoryLimitAfter",
      ]) {
        const value = legalAction.payload[key];
        if (
          typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean"
        )
          context[key] = value;
      }
    }
    if (legalAction.payload?.discardResolved === true) {
      context.discardResolved = true;
      context.discardSide = legalAction.payload.discardSide;
      context.discardCount = legalAction.payload.discardCount;
      context.discardZone = legalAction.payload.discardZone;
      context.redactedKind = "discard";
      if (legalAction.payload.randomizedByCockroach === true)
        context.randomizedByCockroach = true;
      if (typeof legalAction.payload.cockroachCounterTotal === "number")
        context.cockroachCounterTotal =
          legalAction.payload.cockroachCounterTotal;
    }
    if (legalAction.payload?.setupStep === "mulligan") {
      context.setupStep = "mulligan";
      context.setupSide = legalAction.payload.setupSide;
      context.setupDecision = legalAction.payload.setupDecision;
      context.setupStatus = state.setup?.status ?? "complete";
    }
    if (legalAction.payload?.choiceVisibility === "public")
      context.choiceId = legalAction.payload?.choiceId;
    else context.redactedKind = "choice";
    const traceRulesProfile =
      state.trace?.traceRulesProfile ??
      state.traceRulesProfile ??
      "modern_open";
    const blindTrace = traceRulesProfile !== "modern_open";
    const traceBidsRevealed =
      legalAction.payload?.traceResolvedBeforePayments === true
        ? false
        : state.trace?.bidsRevealed === true ||
          legalAction.payload?.traceBidsRevealed === true ||
          typeof legalAction.payload?.runnerStrength === "number" ||
          typeof legalAction.payload?.traceSuccessful === "boolean";
    const hiddenTraceCommit =
      blindTrace &&
      isTraceId(legalAction.payload?.traceId) &&
      legalAction.payload?.traceStarted !== true &&
      (legalAction.payload?.traceStep === "corp_bid" ||
        legalAction.payload?.traceStep === "runner_bid" ||
        legalAction.payload?.traceStep === "runner_bid_payment") &&
      !traceBidsRevealed;
    if (isTraceId(legalAction.payload?.traceId)) {
      context.traceRulesProfile = traceRulesProfile;
      context.traceBidsRevealed = traceBidsRevealed;
      if (hiddenTraceCommit) {
        context.traceBidCommittedSide = legalAction.side;
      }
    }
    const hiddenTracePayloadFields = new Set([
      "corpBid",
      "traceValue",
      "runnerBid",
      "runnerStrength",
      "traceBaseLinkSourceDefinitionId",
      "traceBaseLinkCostPaid",
      "baseLinkValue",
      "traceLinkPaymentChoiceOpened",
      "corpTracePaymentChoiceOpened",
      "traceLinkCreditsSpent",
      "bonusTraceLinkCreditsSpent",
      "runnerCreditsSpent",
      "traceLinkCreditSourceDefinitionIds",
      "corpCreditBid",
      "fortTraceBitPoolSpent",
      "fortTraceBitPoolRemaining",
      "fortTraceBitPoolServerId",
      "recurringTraceCreditPoolSpent",
      "hackerTrackerCountersSpent",
      "traceGrantCreditsSpent",
      "traceGrantCreditsRemaining",
      "traceGrantPaymentSourceDefinitionId",
      "encounterPaymentSourceDefinitionId",
      "temporaryTraceCreditsSpent",
      "temporaryTraceCreditsRemaining",
      "temporaryTraceCreditsSourceDefinitionId",
      "traceLimitAndValueBoost",
      "effectiveTraceLimit",
      "corpBidMax",
    ]);
    for (const key of [
      "eventModificationWindowId",
      "eventModificationKind",
      "eventModificationDecision",
      "eventModificationOutcome",
      "eventModificationCauseDefinitionId",
      "imminentEventId",
      "imminentEventType",
      "affectedSide",
      "agendaPointCost",
      "agendaPointCostPaid",
      "corpBonusAgendaPointsSpent",
      "forfeitedAgendaDefinitionIds",
      "spentAgendaDefinitionIds",
      "specialZone",
      "specialZoneVisibility",
      "specialZoneReason",
      "sourceDefinitionId",
      "originalAmount",
      "preventedAmount",
      "damagePreventionSourceDefinitionIds",
      "preventedTags",
      "preventedTrashCount",
      "preventedPublicCardDefinitionIds",
      "trashPreventionCauseDefinitionId",
      "trashPreventionTargetCount",
      "trashPreventionTargetDefinitionIds",
      "trashPreventionPaymentCredits",
      "enteredMaintenance",
      "sourceTrashed",
      "returnedSourceToGrip",
      "paidCredits",
      "corpStartOverloadAdvancePaid",
      "finalAmount",
      "damagePreventionBypassPaid",
      "damagePreventionBypassCostPerDamage",
      "preservedCounterAmount",
      "remainingVirusCounters",
      "preservedCardDefinitionIds",
      "secretSpendRevealed",
      "secretSpendCorp",
      "secretSpendRunner",
      "secretSpendEndRun",
      "corpCreditsAfter",
      "runnerCreditsAfter",
      "programTrashCount",
      "ambushDefinitionId",
      "accessEffectSourceDefinitionId",
      "accessedFromZone",
      "ambushPaymentAmount",
      "accessAdvancementCost",
      "ambushPaidCost",
      "ambushPaidDamage",
      "ambushPaymentDeclined",
      "hiddenResourcePostMeatDamageDecision",
      "discardedHqCount",
      "corpHqAfter",
      "randomCounterAfter",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
    if (legalAction.payload?.hiddenRunnerResourceRevealed === true) {
      context.hiddenRunnerResourceRevealed = true;
      if (typeof legalAction.payload.hiddenResourceSlotId === "string")
        context.hiddenResourceSlotId = legalAction.payload.hiddenResourceSlotId;
    }
    for (const key of [
      "replacementWindowId",
      "replacementDecision",
      "replacementOutcome",
      "originalEventId",
      "originalEventType",
      "damageType",
      "replacementEventId",
      "replacementEventType",
      "tagsAdded",
      "preventedAmount",
      "v1919RunnerEventAbility",
      "flatlineReplacementAbility",
      "coreDamageRemoved",
      "gripCardsLost",
      "drawnCards",
      "gainedCredits",
      "removedTags",
      "runnerMaxHandSizeAfter",
      "runnerActionsPerTurnOverride",
      "permanentMeatDamagePrevention",
      "agendaPointCostPaid",
      "futureActionDebtAdded",
      "futureActionDebtPending",
      "futureAgendaPointForfeitAdded",
      "futureAgendaPointForfeitPaid",
      "futureAgendaPointForfeitPending",
      "spentAgendaCardId",
      "sourceDefinitionId",
      "cardDefinitionId",
      "scoredAgendaStartDrawDecision",
      "rezInterruptSourceCardId",
      "rezzedCardDefinitionId",
      "serverLabel",
      "rezInterruptUsed",
      "successfulRunWithoutAccess",
    ]) {
      const value = legalAction.payload?.[key];
      if (
        value !== undefined &&
        !(hiddenTraceCommit && hiddenTracePayloadFields.has(key))
      )
        context[key] = value;
    }
    for (const key of [
      "traceId",
      "traceSourceRunId",
      "traceSourceCardInstanceId",
      "traceSourceSubroutineIndex",
      "traceStep",
      "traceLimit",
      "effectiveTraceLimit",
      "corpBidMax",
      "rabbitTraceLimitReduction",
      "sourceDefinitionId",
      "corpBid",
      "traceValue",
      "runnerLink",
      "baseLinkUsed",
      "traceBaseLinkChoiceOpened",
      "traceBaseLinkSourceDefinitionId",
      "traceBaseLinkCostPaid",
      "baseLinkValue",
      "runnerBid",
      "traceLinkPaymentChoiceOpened",
      "traceLinkCreditsSpent",
      "bonusTraceLinkCreditsSpent",
      "runnerCreditsSpent",
      "traceLinkCreditSourceDefinitionIds",
      "runnerStrength",
      "postBidTraceLinkChoiceOpened",
      "postBidTraceLinkSourceDefinitionId",
      "postBidTraceLinkCostPaid",
      "postBidTraceLinkDelta",
      "postBidTraceLinkBonus",
      "traceEffectCanceled",
      "traceResolvedBeforePayments",
      "traceStartReactionPassed",
      "traceStartLinkSourceCardId",
      "traceStartLinkSourceDefinitionId",
      "traceReactionTargetDefinitionId",
      "traceStartLinkAmount",
      "traceStartLinkTotal",
      "sourceEnteredMaintenance",
      "traceFinalFailureSourceCardId",
      "traceFinalFailureSourceDefinitionId",
      "traceBoostDecision",
      "traceBoostSourceCardId",
      "traceBoostSourceDefinitionId",
      "traceBoostTraceSourceDefinitionId",
      "traceBoostAmount",
      "traceBoostBaseBefore",
      "traceBoostBaseAfter",
      "traceBoostOfferedSourceDefinitionId",
      "traceBoostOfferedAmount",
      "traceSuccessCancelCostPaid",
      "traceSuccessful",
      "tagsAdded",
      "cryingCounterCount",
      "cryingLinkReduction",
      "corpTracePaymentChoiceOpened",
      "corpCreditBid",
      "fortTraceBitPoolSpent",
      "fortTraceBitPoolRemaining",
      "fortTraceBitPoolServerId",
      "recurringTraceCreditPoolSpent",
      "hackerTrackerCountersSpent",
      "traceLimitAndValueBoost",
      "hackerTrackerCountersAdded",
      "traceGrantCreditsSpent",
      "traceGrantCreditsRemaining",
      "traceGrantPaymentSourceDefinitionId",
      "encounterPaymentSourceDefinitionId",
      "temporaryTraceCreditsSpent",
      "temporaryTraceCreditsRemaining",
      "temporaryTraceCreditsReturned",
      "temporaryTraceCreditsSourceDefinitionId",
      "fangRunEnded",
      "runnerRunLockCreditCost",
      "runnerRunEnded",
      "traceSuccessEffect",
      "trashedCardDefinitionId",
      "trashedCardType",
      "trashedCount",
      "damageCannotBePrevented",
      "installedResourceTrashForCreditsTriggered",
      "trashForCreditsSourceCardId",
      "trashedCardTitle",
      "creditsGained",
    ]) {
      const value = legalAction.payload?.[key];
      if (
        value !== undefined &&
        !(hiddenTraceCommit && hiddenTracePayloadFields.has(key))
      )
        context[key] = value;
    }
    if (!hiddenTraceCommit) {
      const payment = legalAction.payload?.traceLinkCreditPayments;
      if (payment !== undefined) {
        // A final allocation would disclose which private source was last.
        context.traceLinkCreditPayments = traceLinkReceipts(payment);
      } else {
        for (const key of [
          "traceLinkPaymentSourceDefinitionId",
          "traceLinkPaymentAmount",
        ]) {
          const value = legalAction.payload?.[key];
          if (value !== undefined) context[key] = value;
        }
      }
    }
    if (legalAction.payload?.runnerMemoryCheckpointResolved === true) {
      context.runnerMemoryCheckpointResolved = true;
      for (const key of [
        "runnerMemoryDeficit",
        "memoryFreed",
        "trashedProgramCount",
        "runnerMemoryUsedAfter",
        "runnerMemoryLimitAfter",
      ]) {
        const value = legalAction.payload[key];
        if (typeof value === "number") context[key] = value;
      }
      if (typeof legalAction.payload.trashedCardDefinitionIds === "string") {
        context.trashedCardDefinitionIds =
          legalAction.payload.trashedCardDefinitionIds;
      }
    }
    if (legalAction.payload?.uniqueCleanupResolved === true) {
      context.uniqueCleanupResolved = true;
      context.uniqueCleanupCount = legalAction.payload.uniqueCleanupCount;
      if (isCardDefinitionId(legalAction.payload.uniqueDefinitionId))
        context.uniqueDefinitionId = legalAction.payload.uniqueDefinitionId;
    }
  }
}

export function boundTurnStartTagRollOffer(state: GameState) {
  const choice = state.pendingChoice;
  if (choice?.source !== "corp.start_turn_tag_roll") return undefined;
  const continuation = state.pendingAddTagContinuation;
  const offer = choice.continuation;
  if (
    continuation?.kind !== "corp_start_turn_satellite_choice" ||
    offer?.family !== "corp_start_turn_tag_roll" ||
    choice.side !== "corp" || choice.visibility !== "public" ||
    choice.stateVersion !== state.stateVersion ||
    offer.createdAtStateVersion !== choice.stateVersion ||
    choice.sourceCardInstanceId !== continuation.sourceCardId ||
    choice.sourceCardDefinitionId !== continuation.sourceDefinitionId ||
    offer.sourceCardInstanceId !== continuation.sourceCardId ||
    offer.sourceCardDefinitionId !== continuation.sourceDefinitionId ||
    offer.runAttempts !== continuation.runAttemptsLastTurn
  ) throw Error("public_turn_start_tag_roll_offer_invalid");
  const binding = publicTurnStartTagRollBinding(state, continuation);
  if (!binding || offer.createdAtStateVersion !== binding.originStateVersion ||
      offer.dieFaces !== binding.dieFaces || offer.tagOn !== binding.tagOn)
    throw Error("public_turn_start_tag_roll_offer_invalid");
  return binding;
}

/** Physical root and canonical rule bind the offer independently of the
 * presentation-only cursor. Public origin and ordinal disclose no private ID. */
export function publicTurnStartTagRollBinding(
  state: GameState,
  continuation: Extract<PendingAddTagContinuation, {
    kind: "corp_start_turn" | "corp_start_turn_satellite_choice";
  }>,
): PublicTurnStartTagRollBinding | undefined {
  const { sourceCardId, sourceDefinitionId, nextRootCardIndex, runAttemptsLastTurn } = continuation;
  const source = state.cardInstances[sourceCardId];
  const rule = cardImplementationForDefinitionId(sourceDefinitionId)?.corpUtility;
  if (rule?.kind !== "corp_start_turn_tag_roll_per_runner_run_last_turn")
    throw Error("public_turn_start_tag_roll_binding_invalid");
  if (rule.optional !== true) return undefined;
  if (
    !source?.rezzed || !source.faceup || source.controller !== "corp" ||
    source.zone.side !== "corp" || source.zone.zone !== "serverRoot" ||
    source.definitionId !== sourceDefinitionId ||
    typeof state.turnSerial !== "number" || !Number.isSafeInteger(state.turnSerial) ||
    state.turnSerial <= 0 ||
    !Number.isSafeInteger(nextRootCardIndex) || nextRootCardIndex <= 0 ||
    rezzedCorpRootCardIds(state)[nextRootCardIndex - 1] !== sourceCardId ||
    !Number.isSafeInteger(runAttemptsLastTurn) || runAttemptsLastTurn <= 0 ||
    rule.visibility !== "public" || !Number.isSafeInteger(rule.dieFaces) ||
    !Number.isSafeInteger(rule.tagOn) || rule.tagOn < 1 || rule.tagOn > rule.dieFaces
  ) throw Error("public_turn_start_tag_roll_binding_invalid");
  const cursor = continuation.turnStartTagRollChronicle;
  const opening = continuation.kind === "corp_start_turn_satellite_choice";
  if (!cursor || cursor.startId !== CHRONICLE_START_SLOTS.turnStartTagRoll ||
      !Number.isSafeInteger(cursor.originStateVersion) || cursor.originStateVersion <= 0 ||
      typeof cursor.lastReportedStateVersion !== "number" ||
      !Number.isSafeInteger(cursor.lastReportedStateVersion) ||
      cursor.lastReportedStateVersion > state.stateVersion ||
      (opening
        ? cursor.step !== 0 || cursor.originStateVersion !== state.stateVersion ||
          cursor.lastReportedStateVersion !== cursor.originStateVersion
        : cursor.step !== 1 || cursor.lastReportedStateVersion !== cursor.originStateVersion + 1))
    throw Error("public_turn_start_tag_roll_chronicle_invalid");
  return {
    originStateVersion: cursor.originStateVersion,
    sourceDefinitionId, turnSerial: state.turnSerial, sourceOrdinal: nextRootCardIndex,
    runAttempts: runAttemptsLastTurn, dieFaces: rule.dieFaces, tagOn: rule.tagOn,
  };
}

/** The existing source and actual roll set are authoritative before a tag
 * prevention response, not only when the public result is constructed. */
export function boundTurnStartTagRollSeries(
  state: GameState,
  continuation: Extract<PendingAddTagContinuation, { kind: "corp_start_turn" }>,
): PublicTurnStartTagRollBinding | undefined {
  const binding = publicTurnStartTagRollBinding(state, continuation);
  if (!binding) return undefined;
  if (!Array.isArray(continuation.dieRolls) ||
      continuation.dieRolls.length !== binding.runAttempts ||
      continuation.dieRolls.some(value => !Number.isSafeInteger(value) || value < 1 || value > binding.dieFaces) ||
      continuation.dieRolls.filter(value => value === binding.tagOn).length !== continuation.tagAmount ||
      continuation.tagAmount <= 0 ||
      (continuation.receivedTags !== undefined &&
        (!Number.isSafeInteger(continuation.receivedTags) || continuation.receivedTags < 0 ||
          continuation.receivedTags > continuation.tagAmount)))
    throw Error("public_turn_start_tag_roll_result_invalid");
  return binding;
}

export function assertTurnStartTagRollPreventionBinding(
  state: GameState, event: ImminentEvent, window: EventModificationWindow,
): void {
  const continuation = state.pendingAddTagContinuation;
  if (event.eventType !== "add_tag" || continuation?.kind !== "corp_start_turn") return;
  const binding = boundTurnStartTagRollSeries(state, continuation);
  if (!binding) return;
  const amount = event.payload.amount;
  if (continuation.receivedTags !== undefined ||
      event.controller !== "corp" || event.affectedSide !== "runner" ||
      event.payload.source !== String(binding.sourceDefinitionId) ||
      window.eventType !== "add_tag" || window.eventId !== event.eventId ||
      typeof amount !== "number" || !Number.isSafeInteger(amount) ||
      amount <= 0 || amount > continuation.tagAmount)
    throw Error("public_turn_start_tag_roll_prevention_binding_invalid");
}

type RollContinuation = Extract<PendingAddTagContinuation, {
  kind: "corp_start_turn" | "corp_start_turn_satellite_choice";
}>;
type RollReceipt = Extract<ChronicleReceipt, { kind: "turnStartTagRoll" }>;

/** A received tag is final for its quantity, not necessarily for its caller.
 * The native tag-damage owner may suspend this exact series directly or park
 * it under the first-damage reward. No follow-up owns another tag receipt. */
function pendingTurnStartTagRollSeries(state: GameState) {
  const active = state.pendingAddTagContinuation;
  const reward = state.pendingFirstDamageRewards;
  const parent = reward?.tagReturn;
  const parked = parent?.continuation;
  const continuation = active?.kind === "corp_start_turn" ? active
    : parked?.kind === "corp_start_turn" ? parked : undefined;
  if (!continuation) return undefined;
  if (continuation.receivedTags !== undefined) {
    const damageOpen = continuation === active && !!state.pendingTagDamageReactions?.resolving;
    const rewardOpen = continuation === parked && parent?.callerKind === "corp_start_turn" &&
      reward?.returnTo === "tag_damage";
    if (continuation.receivedTags <= 0 || (!damageOpen && !rewardOpen) ||
        damageExecutionBindingError(state))
      throw Error("public_turn_start_tag_roll_pending_invalid");
  } else if (continuation === parked) throw Error("public_turn_start_tag_roll_pending_invalid");
  return continuation;
}

export function publicTurnStartTagRollContext(
  before: GameState, state: GameState, action: LegalAction,
): Pick<PublicEventPayload, "turnStartTagRollOpened" | "turnStartTagRollDecision" | "turnStartTagRollReceived" | "chronicleParts"> {
  const prior = action.type === "resolve_choice" ? boundTurnStartTagRollOffer(before) : undefined;
  const next = state.pendingChoice?.choiceId !== before.pendingChoice?.choiceId
    ? boundTurnStartTagRollOffer(state) : undefined;
  const result: Pick<PublicEventPayload, "turnStartTagRollOpened" | "turnStartTagRollDecision" | "turnStartTagRollReceived" | "chronicleParts"> = {};
  const parts: PublicChroniclePart[] = [];
  function part(continuation: RollContinuation, receipt: RollReceipt, binding: PublicTurnStartTagRollBinding, finish: boolean) {
    const stored = continuation.turnStartTagRollChronicle;
    if (!stored) throw Error("public_turn_start_tag_roll_chronicle_missing");
    const cursor = finish ? reportChronicleFlowCursor(before, { ...stored }) : stored;
    const value = readPublicChroniclePart({
      originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
      owner: "corp", sourceDefinitionId: binding.sourceDefinitionId,
      status: receipt.phase === "result" ? "completed" : receipt.phase === "declined" ? "declined" : "open",
      receipt,
    });
    if (!value || cursor.originStateVersion !== binding.originStateVersion || cursor.lastReportedStateVersion !== state.stateVersion)
      throw Error("public_turn_start_tag_roll_chronicle_invalid");
    parts.push(value);
  }
  function terminal(binding: PublicTurnStartTagRollBinding) {
    return (action.resolvedEffects ?? []).flatMap((effect, effectId) =>
      effect.turnStartTagRoll?.originStateVersion === binding.originStateVersion
        ? [{ effect, effectId }] : []);
  }
  if (prior) {
    const continuation = before.pendingAddTagContinuation as RollContinuation;
    const use = action.payload?.satelliteMonitorsUsed === true;
    const decline = action.payload?.satelliteMonitorsDeclined === true;
    if (
      action.type !== "resolve_choice" || action.side !== "corp" ||
      action.payload?.choiceId !== before.pendingChoice?.choiceId ||
      state.turnSerial !== before.turnSerial || use === decline ||
      (next && (next.turnSerial !== prior.turnSerial || next.sourceOrdinal <= prior.sourceOrdinal))
    ) throw Error("public_turn_start_tag_roll_decision_invalid");
    if (decline) {
      result.turnStartTagRollDecision = { ...prior, decision: "decline" };
      part(continuation, { kind: "turnStartTagRoll", phase: "declined" }, prior, true);
    } else {
      const completed = terminal(prior);
      const pending = completed.length === 0 ? pendingTurnStartTagRollSeries(state) : undefined;
      if (completed.length === 1) {
        if (!sameTurnStartTagRollBinding(completed[0]?.effect.turnStartTagRoll, prior))
          throw Error("public_turn_start_tag_roll_decision_invalid");
        result.turnStartTagRollDecision = { ...prior, decision: "use", pending: false };
        part(continuation, { kind: "turnStartTagRoll", phase: "result", effectId: completed[0]!.effectId }, prior, true);
      } else if (completed.length === 0 && pending?.kind === "corp_start_turn") {
        const binding = boundTurnStartTagRollSeries(state, pending);
        if (!sameTurnStartTagRollBinding(binding, prior))
          throw Error("public_turn_start_tag_roll_pending_invalid");
        result.turnStartTagRollDecision = { ...prior, decision: "use", pending: true, rolls: [...pending.dieRolls] };
        part(pending, { kind: "turnStartTagRoll", phase: "pending" }, prior, false);
      } else throw Error("public_turn_start_tag_roll_decision_invalid");
    }
  } else if (action.resolvedEffects?.some(effect => effect.turnStartTagRoll)) {
    const continuation = pendingTurnStartTagRollSeries(before);
    const binding = continuation && boundTurnStartTagRollSeries(before, continuation);
    if (continuation && binding) {
      const completed = terminal(binding);
      if (completed.length > 0) {
        if (completed.length !== 1 || !sameTurnStartTagRollBinding(completed[0]?.effect.turnStartTagRoll, binding))
          throw Error("public_turn_start_tag_roll_result_invalid");
        part(continuation, { kind: "turnStartTagRoll", phase: "result", effectId: completed[0]!.effectId }, binding, true);
      }
    }
  }
  // The actual tag mutation can precede a separate damage/reward answer.
  // Bind that event once, not as a second choice or a new flow step.
  const previous = before.pendingAddTagContinuation;
  const previousTagEvent = before.imminentEvent;
  const tagResponse = !prior && previous?.kind === "corp_start_turn" &&
    previous.receivedTags === undefined && before.eventModificationWindow?.eventType === "add_tag" &&
    previousTagEvent?.eventType === "add_tag" && before.eventModificationWindow.eventId === previousTagEvent.eventId &&
    previousTagEvent.payload.source === String(previous.sourceDefinitionId) &&
    action.type === "resolve_choice" && action.payload?.choiceId === before.pendingChoice?.choiceId;
  const receiptOrigin = prior && action.payload?.satelliteMonitorsUsed === true ? prior
    : tagResponse ? boundTurnStartTagRollSeries(before, previous) : undefined;
  const actualTags = action.payload?.tagsAdded;
  if (receiptOrigin && typeof actualTags === "number" && Number.isSafeInteger(actualTags) &&
      actualTags > 0 && !terminal(receiptOrigin).length && before.turnSerial === state.turnSerial) {
    const pending = pendingTurnStartTagRollSeries(state);
    if (pending?.receivedTags === actualTags) {
      const binding = boundTurnStartTagRollSeries(state, pending);
      if (binding && sameTurnStartTagRollBinding(binding, receiptOrigin) &&
          (!tagResponse || pending.dieRolls.length === previous.dieRolls.length &&
            pending.dieRolls.every((roll, index) => roll === previous.dieRolls[index]))) {
        result.turnStartTagRollReceived = { ...binding, rolls: [...pending.dieRolls], receivedTags: actualTags };
      }
    }
  }
  if (next) {
    const continuation = state.pendingAddTagContinuation as RollContinuation;
    result.turnStartTagRollOpened = next;
    part(continuation, { kind: "turnStartTagRoll", phase: "opened" }, next, false);
  }
  if (parts.length) result.chronicleParts = parts;
  return result;
}

export function publicResolvedTurnStartOrder(
  previousState: GameState,
  legalAction: LegalAction,
) {
  const choice = previousState.pendingChoice;
  if (legalAction.type !== "resolve_choice" || !choice) return undefined;
  const corp = isChoiceSourceOf(choice.source, "corp_start.order");
  const runner = isChoiceSourceOf(choice.source, "runner_start.order");
  if (!corp && !runner) return undefined;
  const side = corp ? ("corp" as const) : ("runner" as const);
  if (
    choice.side !== side ||
    legalAction.side !== side ||
    legalAction.payload?.choiceId !== choice.choiceId ||
    choice.stateVersion !== previousState.stateVersion
  )
    throw Error("public_turn_start_order_resolution_binding_invalid");
  return { side, stateVersion: choice.stateVersion };
}
