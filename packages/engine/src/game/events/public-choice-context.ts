import { delayedAgendaAtSlot } from "../turn/delayed-agenda-access";
import {
  isCardDefinitionId,
  isTraceId,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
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
