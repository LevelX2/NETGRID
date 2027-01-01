import { boundBrokenIceVirusCounterOutcome } from "./event-details/counters";
import { drawReplacementChronicle } from "./event-details/draws";
import { runStartDecision } from "./run-start-movement";
import { chronicleResourceSacrificeRemoteRun } from "./resource-sacrifice-remote-run";
import { cardRunOpening } from "./card-run-opening";
import { temporaryRunGrant } from "./run-temporary-credits";
import { reservedRunActionReceipt, additionalRunActionReceipt } from "./reserved-run-start";
import { runStartFunding } from "./run-credit-payment";
import { paymentSupport } from "./payment-support";
import { breakerPauseTitle, breakerPause } from "./breaker-payment";
import { basicResourceTrashPayment } from "./chronicle-corp-resource-trash";
import { endTurnSourceTrash } from "./leave-play-payment";
import { storedAccessTrashChronicle } from "./stored-access-trash";
import { aubreyRunPairChronicle } from "./chronicle-aubrey-run-pair";
import { runnerConnectionProgrammeChronicle } from "./runner-connection-programme";
import { selectiveVirusRemovalChronicle } from "./chronicle-selective-virus-removal";
import { archiveServiceChronicle } from "./archive-service-chronicle";
import { counterSabotageChronicle } from "./chronicle-counter-sabotage";
import { runnerTitleRecallChronicle } from "./chronicle-runner-title-recall";
import { hostedOperationChronicle } from "./chronicle-hosted-operations";
import { runnerBadPublicityChronicle } from "./chronicle-runner-bad-publicity";
import { installedIceProtectionChronicle } from "./chronicle-installed-ice-protection";
import { paidBreakCountertraceChronicle } from "./chronicle-paid-break-countertrace";
import { runnerTrashRewardChronicle } from "./chronicle-runner-trash-reward";
import { visibleCardFields } from "./card-details";
import type {
  ChronicleCategory,
  ChronicleContext,
  ChronicleTranslate,
  ChronicleItem,
  ChronicleIcon,
  ChronicleVisibility,
  ChronicleViewer,
} from "./types";
import { brokenIceVirusStep, type ChoiceEvent } from "./resolved-choices";
import {
  stringValue,
  sideValue,
  numberValue,
  positiveIntegerValue,
  resolvedEffectsFromPayload,
} from "./payload";
import { payloadAbilityId } from "../../actions/action-payload";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { accessPositionFromPayload } from "../../actions/access-progress";
import { SOCIAL_ENGINEERING_ID } from "./card-ids";
import { computerSourceForActor, semanticChronicleSubject } from "./wording";
import { shouldMergeCardResolverEffect } from "./card-summary";
import { publicCardTitle, requirePublicCardTitle } from "../../cards/public-card-presentation";
import { accessLocation, chronicleServerLabel as semanticServerLabel, runTargetInHeading } from "./chronicle-public-location";
import {
  semanticSocialEngineeringChoicePresentation,
  semanticTraceChoicePresentation,
} from "./localized-choice";
import { maintenancePaymentChronicle } from "./maintenance-payment-chronicle";
import { formatSemanticChronicleEffect } from "./localized-effect";
import { discardPriceHqChronicle } from "./chronicle-discard-price-hq";
import { hasRevealedSearchInstallClaim, revealedSearchInstallPart, revealedSearchInstallStandaloneTitle, withoutRevealedSearchInstallPrimary, corpArchivesRecoveryLocalSource, runnerGripReturnLocalSource, hasDirectHeapInstallClaim, directStackInstallLocalSource } from "./result-list";
import { hqOperationReviewChronicle } from "./chronicle-hq-operation-review";
import { cyberpunkBreachChronicle } from "./chronicle-cyberpunk-breach";
import { runRezSurchargeChronicle } from "./chronicle-run-rez-surcharge";
import { actionUseFromPayload } from "./action-use";
import { chronicleEventDetail } from "./event-detail";
import { hostedCreditActionTitle } from "./credit-payment";
import { chronicleEventSupplement } from "./event-supplements";
import { chronicleFaceupCorpHqDiscards } from "./faceup-corp-hq-discards";
import { corpTracePaymentChronicle } from "./corp-trace-payment";
import { hardwareRunEnd } from "./trace-hardware";
import { traceLinkPaymentChronicle } from "./trace-link-payment-chronicle";
import { chronicleTurnNarration } from "./chronicle-narration";

function semanticChronicleCategory(actionType: string): ChronicleCategory {
  if (
    ["mandatory_draw", "end_turn", "forgo_action", "gain_actions"].includes(
      actionType,
    )
  )
    return "turn";
  if (
    [
      "gain_credit",
      "gain_credits",
      "corp_gain_credit",
      "lose_credits",
      "runner_lose_credits",
      "take_hosted_credits",
      "add_hosted_credits",
    ].includes(actionType)
  )
    return "economy";
  if (
    actionType.includes("run") ||
    [
      "rez_ice",
      "decline_rez",
      "pump_breaker",
      "break_subroutine",
      "resolve_subroutine",
      "jack_out",
      "access_card",
      "decline_trash",
    ].includes(actionType)
  )
    return "run";
  if (["score_agenda", "steal_agenda"].includes(actionType)) return "agenda";
  if (
    [
      "damage",
      "add_tags",
      "give_runner_tag",
      "remove_tag",
      "remove_tags",
      "bad_publicity",
      "time_expired",
    ].includes(actionType)
  )
    return "danger";
  if (actionType === "game_created") return "system";
  return "card";
}

function semanticChronicleTitleKey(actionType: string): string {
  if (actionType === "game_created") return "event.gameCreated";
  if (actionType === "time_expired") return "event.timeExpired";
  if (actionType === "mandatory_draw") return "event.mandatoryDrawStarted";
  if (actionType === "draw_card" || actionType === "draw_cards")
    return "event.cardsDrawn";
  if (["gain_credit", "gain_credits", "corp_gain_credit"].includes(actionType))
    return "event.creditsGained";
  if (["lose_credits", "runner_lose_credits"].includes(actionType))
    return "event.creditsLost";
  if (actionType === "install_card") return "event.cardInstalled";
  if (["play_event", "play_operation"].includes(actionType))
    return "event.cardPlayed";
  if (["rez_card", "rez_ice"].includes(actionType)) return "event.cardRezzed";
  if (actionType === "advance_card") return "event.cardAdvanced";
  if (actionType === "repair_card") return "event.cardMaintained";
  if (actionType === "score_agenda") return "event.agendaScored";
  if (actionType === "steal_agenda") return "event.agendaStolen";
  if (actionType === "start_run") return "event.runStarted";
  if (actionType === "continue_run") return "event.runContinued";
  if (actionType === "jack_out") return "event.runJackedOut";
  if (actionType.includes("end_the_run")) return "event.runEnded";
  if (actionType === "access_card") return "event.cardAccessed";
  if (actionType === "trash_resource") return "details.corpResourceTrashed";
  if (
    [
      "trash_card",
      "trash_accessed_card",
      "trash_source",
      "trash_source_when_empty",
      "trash_installed_program",
    ].includes(actionType)
  )
    return "event.cardTrashed";
  if (actionType === "damage") return "event.damage";
  if (["add_tags", "give_runner_tag"].includes(actionType))
    return "event.tagsGained";
  if (["remove_tag", "remove_tags"].includes(actionType))
    return "event.tagsRemoved";
  if (actionType === "bad_publicity") return "event.badPublicity";
  if (actionType === "initiate_trace") return "event.traceStarted";
  if (actionType === "resolve_choice") return "event.choiceResolved";
  if (actionType === "break_subroutine") return "event.subroutineBroken";
  if (actionType === "resolve_subroutine") return "event.subroutineResolved";
  if (actionType === "pump_breaker") return "event.breakerPumped";
  if (
    [
      "purge_counters",
      "purge_virus_counters",
      "purge_runner_virus_counters",
    ].includes(actionType)
  )
    return "event.countersPurged";
  if (["trigger_ability", "activated_card_ability"].includes(actionType))
    return "event.abilityUsed";
  if (actionType === "end_turn") return "event.turnEnded";
  if (actionType === "forgo_action") return "event.actionForgone";
  return "event.actionResolved";
}

export function formatSemanticChronicleEvent(
  event: ChoiceEvent,
  side: ChronicleViewer,
  context: Omit<ChronicleContext, "side"> & { translate: ChronicleTranslate },
): ChronicleItem {
  const translate = context.translate;
  const scopedSearch = hasRevealedSearchInstallClaim(event);
  const searchAlreadyPresented = event.revealedSearchPrimaryHandled === true;
  const localSearch = scopedSearch ? revealedSearchInstallPart(event) : undefined;
  const searchTitle = scopedSearch && !searchAlreadyPresented ? revealedSearchInstallStandaloneTitle(event, context.cardPresentationsById, translate) : undefined;
  if (scopedSearch && !searchAlreadyPresented && !searchTitle) return {
    id: String(event.eventId), category:"system", importance:"important", visibility:"redacted",
    diagnostic:"revealed-search-install-invalid", hasProjectedOutcome:true,
    title:translate("panel.sequenceInvalid",{eventId:event.eventId}), chips:[], cardDetailLines:[], groupLabel:translate("category.system"),
  };
  if (scopedSearch) event = withoutRevealedSearchInstallPrimary(event);
  const searchInstallCost = localSearch?.facts.phase === "installed" && "installCredits" in localSearch.facts ? localSearch.facts.installCredits : undefined;
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  const abilityId = payloadAbilityId(payload);
  const virus = brokenIceVirusStep(abilityId);
  const actor = sideValue(payload.actor);
  const bonusDecline = payload.bonusRunDecline;
  const unavailable = payload.fortSequenceResult?.stage === "unavailable" ? payload.fortSequenceResult : undefined;
  const socialEngineeringChoice =
    actionType === "resolve_choice" &&
    cardDefinitionIdValue(payload.sourceDefinitionId) === SOCIAL_ENGINEERING_ID;
  const publicStackToGripReveal =
    actionType === "resolve_choice" &&
    stringValue(payload.hiddenZoneAction) === "p3_37_search_stack_to_grip" &&
    stringValue(payload.publicRevealKind) === "reveal" &&
    cardDefinitionIdValue(payload.publicRevealDefinitionId) !== undefined;
  const temporaryEncounterChosen =
    actionType === "resolve_choice" &&
    payload.hiddenZoneAction === "successful_run_temporary_encounter";
  const temporaryEncounterDeclined =
    actionType === "resolve_choice" &&
    payload.hiddenZoneAction === "successful_run_intervention_declined";
  const publicStackRevealDefinitionId = publicStackToGripReveal
    ? cardDefinitionIdValue(payload.publicRevealDefinitionId)
    : undefined;
  const publicAccessRevealDefinitionId =
    actionType === "access_card" && payload.publicRevealKind === "reveal"
      ? cardDefinitionIdValue(payload.publicRevealDefinitionId)
      : undefined;

  let category =
    (actionType === "play_event" && payload.runnerEventRun === true) ||
    (actionType === "resolve_choice" && virus)
      ? "run"
      : semanticChronicleCategory(actionType);
  const isAi = computerSourceForActor(payload, actor);
  const subject = semanticChronicleSubject(actor, side, isAi, translate);
  const amount =
    numberValue(payload.gainedCredits) ??
    numberValue(payload.gainCreditsAmount) ??
    numberValue(payload.amount) ??
    numberValue(payload.count) ??
    numberValue(payload.discardCount) ??
    1;
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const cardDefinitionId =
    publicStackRevealDefinitionId ??
    publicAccessRevealDefinitionId ??
    bonusDecline?.sourceDefinitionId ??
    payload.fortSequenceStart?.sourceDefinitionId ??
    unavailable?.sourceDefinitionId ??
    payload.optionalBonusRunSourceDefinitionId ??
    cardDefinitionIdValue(payload.cardDefinitionId) ??
    sourceDefinitionId ??
    (actionType !== "resolve_choice" && virus ? undefined : cardDefinitionIdValue(payload.targetCardDefinitionId));
  const mergedEffects = resolvedEffectsFromPayload(
    payload.resolvedEffects,
  ).filter((effect) => shouldMergeCardResolverEffect(event, effect));
  const firstResult =
    actionType === "activated_card_ability" ? mergedEffects[0] : undefined;
  let reportedHostedEffectId: number | undefined;
  const resolverTitle =
    cardDefinitionId === undefined
      ? undefined
      : mergedEffects.find(
          (effect) =>
            effect.sourceDefinitionId === cardDefinitionId &&
            effect.sourceTitle,
        )?.sourceTitle;
  const paidTrash =
    actionType === "trash_resource"
      ? basicResourceTrashPayment(event, context)
      : undefined;
  const boundCardTitle =
    (bonusDecline ? requirePublicCardTitle(bonusDecline.sourceDefinitionId, context.cardPresentationsById) : undefined) ??
    paidTrash?.card ??
    (socialEngineeringChoice ? "Social Engineering" : undefined) ??
    context.cardTitle ??
    publicCardTitle(cardDefinitionId, context.cardPresentationsById) ??
    stringValue(payload.title) ??
    (cardDefinitionId === sourceDefinitionId
      ? stringValue(payload.sourceTitle)
      : undefined) ??
    resolverTitle;
  // A noun needed in a sentence is not a card reference for the panel or cue.
  const cardTitle = boundCardTitle ?? translate("card.unknown");
  const server = semanticServerLabel(
    stringValue(payload.serverLabel) ??
      context.accessContext?.serverLabel ??
      stringValue(payload.selectedServerLabel) ??
      stringValue(payload.serverId) ??
      context.runServerLabel ??
      undefined,
    translate,
  );
  const support = paymentSupport(event, side);
  const pause = breakerPause(actionType, payload);
  const hiddenRepair = actionType === "repair_card" && (cardDefinitionId === undefined || !!payload.redactedKind);
  let titleKey = semanticChronicleTitleKey(actionType);
  if (payload.requiredInstallRun === "start" && actionType === "start_run")
    titleKey = "event.requiredInstallRunStarted";
  if (
    payload.requiredInstallRun === "unavailable" &&
    actionType === "trigger_ability"
  )
    titleKey = "event.requiredInstallRunUnavailable";
  if (payload.requiredInstallRun === "pending" && actionType === "install_card")
    titleKey = "event.requiredInstallRunPending";
  let titleSubject = subject;
  let titleCount = amount;
  if (actionType === "draw_card" && !payload.corpDrawChoiceOpened) {
    const drawn = numberValue(payload.amount);
    if (drawn === undefined) throw Error("chronicle_draw_count_missing");
    titleCount = drawn;
    if (payload.runnerDrawPending) titleKey = "event.drawStarted";
  }
  let icon: ChronicleIcon | undefined;
  let explicitTitle: string | undefined;
  let breakerConsequences = "";
  let description: string | undefined;
  let detailChips: string[] = [];
  const position = actionType === "access_card"
    ? accessPositionFromPayload(payload)
    : context.accessContext;
  const accessNumber = position?.number;
  const accessTotal = position?.total;
  const numberedAccess =
    accessNumber !== undefined && accessTotal !== undefined && accessTotal > 1;
  const accessPosition = numberedAccess
    ? `${translate("access.cardPosition", {
        number: accessNumber,
        total: accessTotal,
      })}: `
    : "";
  const opening = cardRunOpening(event);
  const temporaryGrant = temporaryRunGrant(event, opening, context.cardPresentationsById, translate);
  const declared = opening?.redirectedFrom;
  const groupedTarget = runTargetInHeading(context.runGroupServerId, payload);
  const socialEngineeringPresentation = socialEngineeringChoice
    ? semanticSocialEngineeringChoicePresentation(
        payload,
        subject,
        declared ? semanticServerLabel(declared, translate) : server,
        translate,
        !declared && groupedTarget,
        !!declared || !!opening?.ended,
      )
    : undefined;
  const criticalPathStatus = stringValue(payload.criticalPathStatus);
  const isCriticalPath =
    cardDefinitionIdValue(payload.criticalPathSourceDefinitionId) !==
      undefined &&
    (criticalPathStatus === "paid" || criticalPathStatus === "resolved");
  const multicompileStatus = stringValue(payload.multicompileStatus);
  const isMulticompile =
    cardDefinitionIdValue(payload.multicompileSourceDefinitionId) !==
      undefined &&
    (multicompileStatus === "opened" ||
      multicompileStatus === "complete" ||
      multicompileStatus === "interrupted");
  const rootSupportStatus = stringValue(payload.rootSupportStatus);
  const rootSupportEvent = {
    install_offered: "event.rootSupportInstallOffered",
    install_declined: "event.rootSupportInstallDeclined",
    installed_rezzed: "event.rootSupportInstalledRezzed",
    install_interrupted: "event.rootSupportInstallInterrupted",
    derez_move: "event.rootSupportDerezMove",
    move_rezzed: "event.rootSupportMoveRezzed",
    move_rez_declined: "event.rootSupportMoveRezDeclined",
  } as const;
  const rootSupportKey =
    rootSupportStatus && Object.hasOwn(rootSupportEvent, rootSupportStatus)
      ? rootSupportEvent[rootSupportStatus as keyof typeof rootSupportEvent]
      : undefined;
  if (isCriticalPath) {
    const source =
      publicCardTitle(
        cardDefinitionIdValue(payload.criticalPathSourceDefinitionId),
        context.cardPresentationsById,
      ) ?? translate("card.unknown");
    explicitTitle = translate(
      criticalPathStatus === "paid"
        ? "event.criticalPathPaid"
        : "event.criticalPathResolved",
      {
        source,
        credits: numberValue(payload.criticalPathPaidCredits) ?? 0,
        clicks: payload.criticalPathMode === "click" ? 1 : 0,
        points: numberValue(payload.criticalPathSpentAgendaPoints) ?? 0,
        before: numberValue(payload.criticalPathHandLimitBefore) ?? 0,
        after: numberValue(payload.criticalPathHandLimitAfter) ?? 0,
      },
    );
    category = "card";
  } else if (isMulticompile) {
    const source =
      publicCardTitle(
        cardDefinitionIdValue(payload.multicompileSourceDefinitionId),
        context.cardPresentationsById,
      ) ?? translate("card.unknown");
    const publicRows = stringValue(payload.multicompilePublicStepsJson);
    let parsed: unknown = [];
    if (publicRows) {
      try {
        parsed = JSON.parse(publicRows);
      } catch {
        /* Older/malformed replay payloads never reveal guessed cards. */
      }
    }
    const cards = Array.isArray(parsed)
      ? parsed.flatMap((row) => {
          if (!row || typeof row.serverId !== "string") return [];
          const cardId = cardDefinitionIdValue(row.definitionId);
          const card = publicCardTitle(cardId, context.cardPresentationsById);
          return card
            ? [
                translate("event.multicompileCard", {
                  card,
                  server: semanticServerLabel(row.serverId, translate),
                }),
              ]
            : [];
        })
      : [];
    explicitTitle = translate(
      multicompileStatus === "opened"
        ? "event.multicompileOpened"
        : multicompileStatus === "interrupted"
          ? "event.multicompileInterrupted"
          : "event.multicompileCompleted",
      {
        source,
        cards: cards.join("; "),
        install: numberValue(payload.multicompileInstallCredits) ?? 0,
        rez: numberValue(payload.multicompileRezCredits) ?? 0,
      },
    );
    category = "card";
  } else if (rootSupportKey) {
    const source =
      publicCardTitle(
        cardDefinitionIdValue(payload.rootSupportSourceDefinitionId),
        context.cardPresentationsById,
      ) ?? translate("card.unknown");
    const target =
      publicCardTitle(
        cardDefinitionIdValue(payload.rootSupportTargetDefinitionId),
        context.cardPresentationsById,
      ) ?? translate("card.unknown");
    const paid = numberValue(payload.rootSupportPaid);
    explicitTitle = translate(rootSupportKey, {
      amount: paid ?? 0,
      source,
      target,
      from: semanticServerLabel(
        stringValue(payload.rootSupportOriginServerId),
        translate,
      ),
      to: semanticServerLabel(
        stringValue(payload.rootSupportTargetServerId),
        translate,
      ),
    });

    category = "card";
  } else if (socialEngineeringPresentation) {
    explicitTitle = socialEngineeringPresentation.title;
    description = socialEngineeringPresentation.description;
    detailChips = socialEngineeringPresentation.chips;
    category = socialEngineeringPresentation.category;
  } else if (temporaryEncounterChosen || temporaryEncounterDeclined) {
    const source =
      publicCardTitle(
        cardDefinitionIdValue(payload.sourceDefinitionId),
        context.cardPresentationsById,
      ) ??
      stringValue(payload.fortWindowSourceTitle) ??
      translate("card.unknown");
    if (temporaryEncounterChosen) {
      const ice =
        publicCardTitle(
          cardDefinitionIdValue(payload.publicRevealDefinitionId),
          context.cardPresentationsById,
        ) ?? translate("card.unknown");
      explicitTitle = translate("event.temporaryEncounterChosen", {
        subject,
        source,
        ice,
      });
      description = translate("event.temporaryEncounterDescription", { ice });
      detailChips = [source, ice];
    } else {
      explicitTitle = translate("event.temporaryEncounterDeclined", {
        subject,
        source,
      });
      detailChips = [source];
    }
    category = "run";
  } else if (publicStackToGripReveal) {
    const sourceDefinitionId = cardDefinitionIdValue(
      payload.sourceDefinitionId,
    );
    const sourceTitle =
      publicCardTitle(sourceDefinitionId, context.cardPresentationsById) ??
      stringValue(payload.sourceTitle) ??
      translate("card.unknown");
    explicitTitle = translate(
      actor === side
        ? "event.stackProgramRevealedYou"
        : "event.stackProgramRevealedOther",
      { subject, source: sourceTitle, program: cardTitle },
    );
    detailChips = [sourceTitle, cardTitle];
    category = "card";
  } else if (support) {
    const card = publicCardTitle(support.source, context.cardPresentationsById) ??
      stringValue(payload.title);
    if (!card) throw Error("chronicle_payment_support_source_missing");
    explicitTitle = translate(
      support.price === 0 ? "event.freeSupport" : "event.paidSupport",
      { subject, card, price: support.price, gain: support.gain },
    );
    category = "economy";
  } else if (typeof payload.runnerEndTurnActionsForgone === "number") {
    explicitTitle = translate("event.runnerTurnEndStarted", {
      subject,
      count: payload.runnerEndTurnActionsForgone,
    });
    category = "turn";
  } else if (endTurnSourceTrash(payload)) {
    const card = publicCardTitle(sourceDefinitionId, context.cardPresentationsById);
    if (!card) throw Error("chronicle_end_turn_trash_source_missing");
    explicitTitle = translate("event.endTurnSourceTrashed", { subject, card });
    category = "card";
  } else if (
    firstResult?.kind === "take_hosted_credits" ||
    firstResult?.kind === "add_hosted_credits"
  ) {
    const take = firstResult.kind === "take_hosted_credits";
    const amount = numberValue(firstResult.amount);
    if (
      amount === undefined ||
      !cardDefinitionId ||
      firstResult.sourceDefinitionId !== cardDefinitionId
    )
      throw Error("chronicle_hosted_action_binding_missing");
    explicitTitle = hostedCreditActionTitle(firstResult, subject, cardTitle, translate);
    reportedHostedEffectId = firstResult.effectId;
    detailChips = take && amount > 0 ? [cardTitle, `+${amount}`] : [cardTitle];
    category = "economy";
  } else if (
    context.accessContext &&
    (actionType === "steal_agenda" || actionType === "trash_accessed_card")
  ) {
    const { grouped: groupedAccess } = accessLocation(context.runGroupServerId, payload);
    const stolen = actionType === "steal_agenda";
    const key = groupedAccess
      ? stolen ? "event.groupedCardAccessedAndStolen" : "event.groupedCardAccessedAndTrashed"
      : stolen
        ? actor === side ? "event.cardAccessedAndStolenYou" : "event.cardAccessedAndStolenOther"
        : actor === side ? "event.cardAccessedAndTrashedYou" : "event.cardAccessedAndTrashedOther";
    explicitTitle = translate(key, { position: accessPosition, subject, card: cardTitle, server });
    detailChips = [
      ...(numberedAccess && accessNumber !== undefined
        ? [
            translate("access.cardPosition", {
              number: accessNumber,
              total: accessTotal,
            }),
          ]
        : []),
      cardTitle,
      ...(groupedAccess ? [] : [server]),
    ];
  } else if (
    actionType === "resolve_choice" &&
    payload.discardResolved === true
  ) {
    const discardCount = numberValue(payload.discardCount);
    const discardZone = stringValue(payload.discardZone);
    titleKey =
      discardCount === undefined ||
      (discardZone !== "archives" && discardZone !== "heap")
        ? "event.discardResultMissing"
        : discardZone === "archives"
          ? "event.cardsDiscardedToArchives"
          : "event.cardsDiscardedToHeap";
    if (discardCount !== undefined) titleCount = discardCount;
    category = "hidden";
    icon = "discard";
  } else if (
    actionType === "resolve_choice" &&
    payload.setupStep === "mulligan"
  ) {
    const setupSide = sideValue(payload.setupSide) ?? actor;
    titleSubject = semanticChronicleSubject(setupSide, side, computerSourceForActor(payload, setupSide), translate);
    const setupDecision = stringValue(payload.setupDecision);
    titleKey =
      setupDecision === "keep"
        ? "event.mulliganKept"
        : setupDecision === "mulligan"
          ? "event.mulliganTaken"
          : "event.mulliganDecisionMissing";
    category = "system";
  } else if (actionType === "resolve_choice" && payload.traceStep) {
    const tracePresentation = semanticTraceChoicePresentation(
      payload,
      side,
      actor,
      isAi,
      translate,
    );
    if (tracePresentation) {
      explicitTitle = tracePresentation.title;
      description = tracePresentation.description;
      detailChips = tracePresentation.chips;
      category = "danger";
    }
  } else if (
    (actionType === "trigger_ability" || actionType === "gain_credit") &&
    abilityId === "pay_to_remove_run_lock"
  ) {
    const paid = positiveIntegerValue(payload.runnerRunLockCreditCost);
    if (actor !== "runner" || !paid || payload.runnerRunLockCleared !== true)
      throw Error("chronicle_trace_run_lock_payment_missing");
    explicitTitle = translate(
      actor === side ? "trace.runLockClearedYou" : "trace.runLockClearedOther",
      { subject, amount: paid },
    );
    detailChips = [
      translate("trace.runLockClearedChip"),
      translate("trace.creditsPaidChip", { amount: paid }),
    ];
    category = "run";
  } else if (unavailable) {
    explicitTitle = translate("details.fortSequenceUnavailable", {
      source: requirePublicCardTitle(unavailable.sourceDefinitionId, context.cardPresentationsById),
      fort: semanticServerLabel(unavailable.attemptedServerId, translate),
    });
    category = "run";
  } else if (bonusDecline) {
    titleKey = "event.optionalBonusRunDeclined";
    category = "run";
  } else if (actionType === "set_hosted_credit_reservation") {
    const remaining = numberValue(payload.hostedCreditsAfter);
    if (
      typeof payload.hostedCreditsReserved !== "boolean" ||
      remaining === undefined ||
      !Number.isSafeInteger(remaining) ||
      remaining < 0
    )
      throw new Error("chronicle_hosted_credit_reservation_result_missing");
    titleKey = payload.hostedCreditsReserved
      ? "event.hostedCreditsReserved"
      : "event.hostedCreditsReleased";
    titleCount = remaining;
  } else if (actionType === "repair_card") {
    if (hiddenRepair) {
      const placement = stringValue(payload.installPlacement);
      titleKey =
        placement === "ice"
          ? "event.hiddenIceMaintained"
          : placement === "root"
            ? "event.hiddenRootMaintained"
            : "event.hiddenCardMaintained";
    } else if (!boundCardTitle) throw Error("chronicle_maintenance_source_missing");
  } else if (
    actionType === "install_card" &&
    actor === "runner" &&
    payload.runnerCostPenaltySupportWindowOpened === true
  ) {
    titleKey = payload.hiddenRunnerResourceInstall === true
      ? "event.hiddenInstallPaymentPending"
      : "event.installPaymentPending";
  } else if (
    actionType === "install_card" &&
    actor === "runner" &&
    payload.hostDefinitionId !== undefined
  ) {
    const host = publicCardTitle(
      cardDefinitionIdValue(payload.hostDefinitionId),
      context.cardPresentationsById,
    );
    if (!host) throw Error("chronicle_program_install_host_missing");
    explicitTitle = translate("event.programHosted", {
      subject: titleSubject,
      card: cardTitle,
      host,
    });
  } else if (actionType === "install_card" && actor === "corp") {
    const installPlacement = stringValue(payload.installPlacement);
    const exposed = payload.corpRootExposedOnInstall === true && cardDefinitionId !== undefined;
    const concealed = !exposed && (Boolean(stringValue(payload.redactedKind)) || payload.hiddenZoneBarrier === true);
    if (concealed) category = "hidden";
    if (installPlacement === "ice") titleKey = "event.corpIceInstalled";
    if (installPlacement === "root") {
      if (exposed) {
        explicitTitle = translate("event.corpRootInstalledExposed", {
          subject: titleSubject,
          card:
            publicCardTitle(cardDefinitionId, context.cardPresentationsById) ??
            stringValue(payload.title) ??
            cardTitle,
          server,
        });
      } else {
        titleKey = "event.corpRootInstalled";
      }
    } else if (installPlacement !== "ice" && concealed) {
      titleKey = stringValue(payload.serverId) || stringValue(payload.serverLabel)
        ? "event.corpConcealedInstalledAtServer"
        : "event.corpConcealedInstalled";
    }
  } else if (
    actionType === "install_card" &&
    actor === "runner" &&
    payload.hiddenRunnerResourceInstall === true
  ) {
    titleKey = "event.hiddenRunnerResourceInstalled";
  } else if (actionType === "advance_card" && actor === "corp") {
    const placement = stringValue(payload.installPlacement);
    const hiddenCard =
      cardDefinitionId === undefined ||
      Boolean(stringValue(payload.redactedKind)) ||
      payload.hiddenZoneBarrier === true;
    if (placement === "root")
      titleKey = hiddenCard
        ? "event.corpRootAdvanced"
        : "event.cardAdvancedInRoot";
    else if (placement === "ice")
      titleKey = hiddenCard
        ? "event.corpIceAdvanced"
        : "event.cardAdvancedBeforeServer";
    else if (stringValue(payload.serverLabel) || stringValue(payload.serverId))
      titleKey = "event.cardAdvancedAtServer";
  } else if (pause === "funding" || (pause && actionType === "pump_breaker")) {
    explicitTitle = breakerPauseTitle(
      pause,
      event,
      subject,
      cardTitle,
      publicCardTitle(
        cardDefinitionIdValue(payload.targetIceDefinitionId),
        context.cardPresentationsById,
      ) ?? stringValue(payload.targetIceTitle),
      translate,
    );
  } else if (actionType === "pump_breaker") {
    titleKey =
      (numberValue(payload.pumpStrengthAmount) ?? 0) < 0
        ? "event.breakerStrengthReducedByAmount"
        : "event.breakerPumpedByAmount";
  } else if (actionType === "break_subroutine") {
    const rawSubroutineIndex = numberValue(payload.subroutineIndex);
    const targetIceTitle =
      publicCardTitle(
        cardDefinitionIdValue(payload.targetIceDefinitionId),
        context.cardPresentationsById,
      ) ?? stringValue(payload.targetIceTitle);
    const boundBreakerTitle =
      publicCardTitle(
        cardDefinitionIdValue(payload.breakerDefinitionId),
        context.cardPresentationsById,
      ) ?? cardTitle;
    const indexes = payload.subroutineIndexes;
    // Payment and overload are final even when the break itself can still fail.
    if (pause === "reaction") {
      explicitTitle = breakerPauseTitle(
        pause,
        event,
        subject,
        boundBreakerTitle,
        targetIceTitle,
        translate,
      );
    } else if (indexes !== undefined) {
      if (
        !Array.isArray(indexes) ||
        indexes.length === 0 ||
        !indexes.every((index) => Number.isSafeInteger(index) && index >= 0) ||
        new Set(indexes).size !== indexes.length ||
        !targetIceTitle ||
        boundBreakerTitle === translate("card.unknown")
      )
        throw new Error("chronicle_multi_break_result_binding_invalid");
      explicitTitle = translate(
        indexes.length === 1
          ? "event.numberedSubroutineBrokenWithBreaker"
          : "event.numberedSubroutinesBrokenWithBreaker",
        {
          subject,
          number: indexes[0] + 1,
          numbers: indexes.map((index) => index + 1).join(", "),
          ice: targetIceTitle,
          breaker: boundBreakerTitle,
        },
      );
    } else if (
      targetIceTitle &&
      rawSubroutineIndex !== undefined &&
      boundBreakerTitle !== translate("card.unknown")
    ) {
      explicitTitle = translate("event.numberedSubroutineBrokenWithBreaker", {
        subject,
        number: rawSubroutineIndex + 1,
        ice: targetIceTitle,
        breaker: boundBreakerTitle,
      });
    } else if (targetIceTitle && rawSubroutineIndex !== undefined) {
      titleKey = "event.numberedSubroutineBroken";
    }
    const abilityUseSurcharge = numberValue(
      payload.breakAbilityUseAdditionalCost,
    );
    if (abilityUseSurcharge !== undefined && abilityUseSurcharge > 0) {
      const ids = stringValue(payload.breakAbilityUseCostSourceDefinitionIds)
        ?.split(",")
        .map(Number);
      const sources = ids?.map((id) =>
        publicCardTitle(
          cardDefinitionIdValue(id),
          context.cardPresentationsById,
        ),
      );
      if (!sources?.length || sources.some((source) => !source))
        throw Error("chronicle_break_ability_use_surcharge_sources_unbound");
      breakerConsequences +=
        " " +
        translate("details.breakAbilityUseSurcharge", {
          amount: abilityUseSurcharge,
          source: sources.join(", "),
        });
    }
    if (payload.breakerTrashedAsCost === true) {
      if (!explicitTitle || !boundBreakerTitle)
        throw new Error("chronicle_breaker_trash_result_missing");
      breakerConsequences +=
        " " + translate("details.sourceTrashed", { source: boundBreakerTitle });
    }
    if (payload.breakerReturnedToGrip === true) {
      if (!explicitTitle || !boundBreakerTitle)
        throw Error("chronicle_breaker_return_to_grip_result_missing");
      breakerConsequences +=
        " " +
        translate("details.breakerReturnedToGrip", {
          source: boundBreakerTitle,
        });
    }
    if (payload.breakerRemovedOnLeavingPlay === true) {
      if (!explicitTitle || !boundBreakerTitle)
        throw Error("chronicle_breaker_removed_on_leaving_play_result_missing");
      breakerConsequences +=
        " " +
        translate("details.breakerRemovedOnLeavingPlay", {
          source: boundBreakerTitle,
        });
    }
    if (payload.breakerEnteredMaintenance === true) {
      if (!explicitTitle)
        throw new Error("chronicle_breaker_maintenance_result_missing");
      breakerConsequences +=
        " " +
        translate("event.breakerOverloadConsequence", {
          breaker: boundBreakerTitle,
        });
    }
  } else if (
    actionType === "continue_run" &&
    payload.encounterContinue === true
  ) {
    const unbrokenSubroutineCount = numberValue(
      payload.unbrokenSubroutineCount,
    );
    if (stringValue(payload.result) === "ended") {
      const resolvedEffects = resolvedEffectsFromPayload(
        payload.resolvedEffects,
      );
      const endRunEffectIndex = resolvedEffects.findIndex((effect) => {
        if (
          stringValue(effect.kind) !== "resolve_subroutine" ||
          effect.endedRun !== true
        )
          return false;
        const subroutineType = stringValue(effect.subroutineType);
        return (
          subroutineType === "end_the_run" ||
          subroutineType === "end_the_run_and_trash_source_at_end_of_turn" ||
          subroutineType === "end_the_run_unless_runner_pays"
        );
      });
      const endRunEffect = resolvedEffects[endRunEffectIndex];
      if (endRunEffect) {
        const endRunItem = formatSemanticChronicleEffect(
          event,
          endRunEffect,
          side,
          translate,
          context.cardPresentationsById,
        );
        explicitTitle = endRunItem.title;
        detailChips = endRunItem.chips.filter(
          (chip) => !actor || chip !== translate(`side.${actor}`),
        );
      } else {
        titleKey = "event.runEnded";
      }
    } else if (unbrokenSubroutineCount === 0) {
      titleKey = "event.icePassed";
    } else {
      titleKey = "event.runContinued";
    }
  } else if (actionType === "access_card") {
    const { grouped, root } = accessLocation(context.runGroupServerId, payload);
    if (root) titleKey = grouped ? "event.groupedRootCardAccessed" : "event.rootCardAccessed";
    else if (grouped) titleKey = "event.groupedCardAccessed";
    else if (numberedAccess)
      titleKey = actor === side ? "event.numberedCardAccessedInServerYou" : "event.numberedCardAccessedInServerOther";
    else titleKey = "event.cardAccessedInServer";
  }
  if (titleKey === "event.requiredInstallRunStarted" && opening) {
    // An Archives breach may redact the access in this same event. Only the
    // public source of the required action can identify the installed card.
    const source = publicCardTitle(sourceDefinitionId, context.cardPresentationsById);
    if (!source) throw Error("chronicle_required_run_source_missing");
    explicitTitle = translate(
      declared ? "event.requiredInstallRunDeclared" :
        groupedTarget ? "event.groupedRequiredInstallRunStarted" : titleKey,
      { subject: titleSubject, card: source, server: declared ? semanticServerLabel(declared, translate) : server },
    );
  }
  if (titleKey === "event.runStarted") {
    if (opening?.runOnly) {
      if (isAi) detailChips.push(translate("details.aiChip"));
      if (!groupedTarget) detailChips.push(server);
    }
    if (declared)
      explicitTitle = translate("event.runDeclared", {
        subject: titleSubject, server: semanticServerLabel(declared, translate),
      });
    else if (groupedTarget) titleKey = "event.groupedRunStarted";
  }
  if (
    titleKey === "event.cardRezzed" && !explicitTitle &&
    payload.encounterTaxServerId && payload.serverId &&
    payload.serverId !== payload.encounterTaxServerId
  )
    explicitTitle = translate("event.cardRezzed", {
      subject: titleSubject,
      card: translate("details.cardAtFort", {
        card: cardTitle,
        server: semanticServerLabel(payload.serverId, translate),
      }),
    });
  const entryContinuation =
    titleKey === "event.runContinued" && !explicitTitle &&
    payload.encounterTaxServerId !== undefined;
  if (entryContinuation && payload.result === "ended")
    titleKey = "event.runEnded";
  if (titleKey === "event.runContinued" && !explicitTitle) {
    const destinationIcePosition = positiveIntegerValue(
      payload.runDestinationIcePosition,
    );
    if (
      payload.runDestination === "ice" &&
      destinationIcePosition !== undefined
    ) {
      explicitTitle = translate(groupedTarget ? "event.groupedRunToIce" : "event.runContinuedToIce", {
        subject: titleSubject,
        server,
        number: destinationIcePosition,
      });
    } else if (payload.runDestination === "root") {
      explicitTitle = translate(groupedTarget ? "event.groupedRunToRoot" : "event.runContinuedToRoot", {
        subject: titleSubject,
        server,
      });
    } else if (groupedTarget) titleKey = "event.groupedRunContinued";
  }
  const targetIceTitle =
    publicCardTitle(
      cardDefinitionIdValue(payload.targetIceDefinitionId),
      context.cardPresentationsById,
    ) ??
    stringValue(payload.targetIceTitle) ??
    cardTitle;
  const rawSubroutineIndex = numberValue(payload.subroutineIndex);
  const presentedPumpStrength =
    payload.aiPumpPresentation === true
      ? numberValue(payload.pumpStrengthTotal)
      : undefined;
  const publiclyIdentifiedCardResult =
    [
      "access_card",
      "steal_agenda",
      "trash_accessed_card",
      "trash_resource",
      "score_agenda",
      "play_event",
      "play_operation",
      "rez_card",
      "rez_ice",
    ].includes(actionType) &&
    cardDefinitionIdValue(payload.cardDefinitionId) !== undefined;
  const publiclyRevealedTraceResult =
    actionType === "resolve_choice" &&
    payload.traceBidsRevealed === true &&
    typeof payload.traceSuccessful === "boolean";
  const atomaryHeap=event.directStackInstallPrimaryHandled&&hasDirectHeapInstallClaim(event);
  const visibility: ChronicleVisibility =
    event.runnerGripReturnPrimaryHandled || atomaryHeap ? "redacted" :
    actionType === "resolve_choice" && payload.discardResolved === true && actor === "corp"
      ? "redacted"
      : actionType === "game_created" ||
          (actionType === "resolve_choice" && payload.setupStep === "mulligan")
      ? "system"
      : publiclyIdentifiedCardResult ||
          isCriticalPath ||
          isMulticompile ||
          rootSupportKey !== undefined ||
          socialEngineeringPresentation?.visibility === "public" ||
          publiclyRevealedTraceResult ||
          publicStackToGripReveal ||
          publicAccessRevealDefinitionId !== undefined ||
          ((payload.hiddenZoneAction === "expose_installed_card_review" ||
            payload.hiddenZoneAction === "expose_installed_card_finish") &&
            cardDefinitionIdValue(payload.publicRevealDefinitionId) !== undefined) ||
          temporaryEncounterChosen ||
          temporaryEncounterDeclined
        ? "public"
        : hiddenRepair || stringValue(payload.redactedKind) ||
            payload.hiddenZoneBarrier === true
          ? "redacted"
          : "public";
  const stealthLost = numberValue(payload.postBreakStealthLoss);
  const stealthPending = numberValue(payload.postBreakStealthLossPending);
  if (actionType === "break_subroutine") {
    const stealthDetail =
      stealthPending && stealthPending > 0
        ? translate("event.postBreakStealthPending", { amount: stealthPending })
        : stealthLost && stealthLost > 0
          ? translate("event.postBreakStealthLost", { amount: stealthLost })
          : undefined;
    if (stealthDetail)
      description = [description, stealthDetail].filter(Boolean).join(" ");
  } else if (
    actionType === "resolve_choice" &&
    stealthLost &&
    stealthLost > 0
  ) {
    const id = cardDefinitionIdValue(
      payload.postBreakStealthBreakerDefinitionId,
    );
    if (id !== undefined) {
      const breaker = publicCardTitle(id, context.cardPresentationsById);
      if (!breaker) throw Error("chronicle_stealth_loss_breaker_missing");
      explicitTitle = translate("event.postBreakStealthChoice", {
        subject,
        breaker,
        amount: stealthLost,
      });
      category = "run";
    }
  }
  if (runStartFunding(actionType, payload) && payload.prepaidRunPaymentPending !== true) {
    if (!payload.serverLabel && !payload.serverId)
      throw Error("chronicle_run_funding_target_missing");
    const fromCard = actionType === "activated_card_ability";
    if (fromCard && (!cardDefinitionId || !publicCardTitle(cardDefinitionId, context.cardPresentationsById)))
      throw Error("chronicle_run_funding_source_missing");
    explicitTitle = translate(fromCard ? "event.cardRunFunding" : "event.runFunding", {
      subject, server, card: cardTitle,
    });
  }
  const installedListTitle = actionType === "install_card" && actor === "runner" &&
    payload.hiddenRunnerResourceInstall !== true &&
    context.resultListInstallationSourceDefinitionId === cardDefinitionIdValue(payload.cardDefinitionId) &&
    context.resultListInstallationSourceDefinitionId !== undefined
      ? publicCardTitle(context.resultListInstallationSourceDefinitionId, context.cardPresentationsById)
      : undefined;
  // An installed recovery source is public independently of the hidden
  // Archives choice. Do not unredact the event or infer an unproved target.
  const scopedPublicSourceId = event.runnerGripReturnPrimaryHandled
    ? runnerGripReturnLocalSource(event)
    : atomaryHeap ? directStackInstallLocalSource(event)
      : event.corpArchivesRecoveryPrimaryHandled && actionType === "trigger_ability"
      ? corpArchivesRecoveryLocalSource(event) : undefined;
  const scopedPublicSourceTitle = publicCardTitle(scopedPublicSourceId, context.cardPresentationsById);
  const title =
    explicitTitle ??
    translate(titleKey, {
      subject: titleSubject,
      amount: paidTrash?.amount ?? amount,
      count: titleCount,
      card: installedListTitle ?? (event.runnerGripReturnPrimaryHandled || atomaryHeap || visibility === "redacted" ? scopedPublicSourceTitle??translate("card.unknown") : cardTitle),
      server,
      strength: Math.abs(
        presentedPumpStrength ?? numberValue(payload.pumpStrengthAmount) ?? 1,
      ),
      ice:
        visibility === "redacted" ? translate("card.unknown") : targetIceTitle,
      ...(actionType === "access_card"
        ? { position: accessPosition, ...(numberedAccess ? { number: accessNumber, total: accessTotal } : {}) }
        : { number: rawSubroutineIndex !== undefined ? rawSubroutineIndex + 1 : 1 }),
    });
  const settledHqReview = event.settledReceipts?.has("discardPriceHq") === true;
  const actionUse = settledHqReview ? undefined :
    context.actionUse ?? actionUseFromPayload(payload, translate);
  const turnNumber = positiveIntegerValue(context.turnNumber);
  const groupLabel =
    category === "system"
      ? translate("group.system")
      : category === "run"
        ? translate("group.run", { server })
        : context.turnSide || actor
          ? translate("group.turn", {
              side: translate(`side.${context.turnSide ?? actor}`),
              number: turnNumber ?? "",
            })
          : translate(`group.${category}`);
  const item: ChronicleItem = {
    id: String(event.eventId),
    category,
    importance:
      actionType === "time_expired" || actionType === "steal_agenda"
        ? "critical"
        : category === "danger" ||
      category === "agenda" ||
      publicStackToGripReveal ||
      temporaryEncounterChosen
        ? "important"
        : "normal",
    visibility,
    ...(actor ? { actor } : {}),
    ...(actionUse ? { actionUse } : {}),
    ...(icon ? { icon } : {}),
    title,
    ...(description ? { description } : {}),
    chips: [
      ...(actor ? [translate(`side.${actor}`)] : []),
      translate(`category.${category}`),
      ...(actionType === "mandatory_draw" && turnNumber ? [groupLabel] : []),
      ...(actionType === "time_expired" ? [translate("event.playerClockChip")] : []),
      ...detailChips,
    ],
    ...visibleCardFields(visibility, {
      cardDefinitionId, cardTitle: boundCardTitle,
      cardText: context.cardText,
      cardDetailLines: context.cardDetailLines,
    }),
    groupLabel,
  };
  if (actionType === "repair_card") {
    const payment = maintenancePaymentChronicle(
      payload,
      context.cardPresentationsById,
      translate,
    );
    if (payment) item.title += ` ${payment}`;
  }
  const completeHqDiscardBatch = actionType === "resolve_choice"
    ? abilityId === "successful_hq_run_corp_pay_to_retain_hq"
      ? { count: numberValue(payload.discardedCount) }
      : payload.hiddenZoneAction === "draw_discard" || payload.hiddenZoneAction === "discard_gain_draw"
        ? { count: numberValue(payload.movedCount) }
        : undefined
    : undefined;
  const faceupHqDiscards = chronicleFaceupCorpHqDiscards(payload, context, completeHqDiscardBatch);
  const detail = chronicleEventDetail(event, side, context, subject, server, faceupHqDiscards);
  const {
    replaceCardContext,
    includeActionTitle,
    reportedInstallCost: ordinaryReportedInstallCost,
    runStartTollOffer,
    operationAllocation,
    runStartEncounter,
    reportedRezPayment,
    reportedDrawTax,
    reportedSourceTrash,
    ...fields
  } = detail ?? {};
  const reportedInstallCost = searchInstallCost ?? ordinaryReportedInstallCost;
  if (
    replaceCardContext &&
    (!fields.cardDefinitionId || fields.cardDefinitionId !== item.cardDefinitionId)
  ) {
    delete item.cardDefinitionId;
    delete item.cardTitle;
    delete item.cardText;
    item.cardDetailLines = [];
  }
  const additionalRun = opening && (opening.runOnly || opening.bonus || payload.fortSequenceStart)
    ? additionalRunActionReceipt(payload, context) : undefined;
  let result: ChronicleItem = { ...item, ...fields };
  if (result.diagnostic) return result;
  if (settledHqReview) result.hasProjectedOutcome = fields.title !== undefined || explicitTitle !== undefined;
  else if (actionType === "resolve_choice" || context.resultListOwnsAction)
    result.hasProjectedOutcome = fields.title !== undefined || explicitTitle !== undefined ||
      (!context.resultListOwnsAction && titleKey !== "event.choiceResolved");
  function replaceTitle(text: string) {
    result.title = text;
    if (settledHqReview || actionType === "resolve_choice" || context.resultListOwnsAction) result.hasProjectedOutcome = true;
  }
  function appendOutcome(text: string) {
    replaceTitle(result.hasProjectedOutcome === false ? text : `${result.title} ${text}`);
  }
  if (includeActionTitle && fields.title)
    result.title = `${item.title} ${fields.title}`;
  if (result.visibility === "redacted") {
    delete result.cardDefinitionId;
    delete result.cardTitle;
    delete result.cardText;
    result.cardDetailLines = [];
    // The title can cite a public grant even if the simultaneous access is protected.
    if (additionalRun?.publicTitleSource)
      result.publicTitleSource = additionalRun.publicTitleSource;
    else if(scopedPublicSourceId!==undefined&&scopedPublicSourceTitle)
      result.publicTitleSource={cardDefinitionId:scopedPublicSourceId,title:scopedPublicSourceTitle};
  }
  const cyberpunk = cyberpunkBreachChronicle(event, context);
  if (cyberpunk) appendOutcome(cyberpunk);
  const privateReview = hqOperationReviewChronicle(event, context);
  if (privateReview) replaceTitle(privateReview);
  const replacedTerritories =
    typeof payload.territoryReplacedDefinitionIds === "string"
      ? payload.territoryReplacedDefinitionIds
          .split(",")
          .map((id) =>
            publicCardTitle(
              cardDefinitionIdValue(Number(id)),
              context.cardPresentationsById,
            ),
          )
          .filter(Boolean)
      : [];
  if (replacedTerritories.length)
    appendOutcome(translate("details.territoryReplacement", {
      cards: replacedTerritories.join(", "),
    }));
  if (
    typeof payload.territoryRunnerHandSizeBefore === "number" &&
    typeof payload.territoryRunnerHandSizeAfter === "number"
  )
    appendOutcome(translate("details.territoryHandSizeChanged", {
      before: payload.territoryRunnerHandSizeBefore,
      after: payload.territoryRunnerHandSizeAfter,
    }));
  const trashReward = runnerTrashRewardChronicle(event, context);
  if (trashReward) appendOutcome(trashReward);
  const publicityTitle = runnerBadPublicityChronicle(event, context);
  if (publicityTitle) {
    if (actionType === "play_event") appendOutcome(publicityTitle);
    else replaceTitle(publicityTitle);
  }
  const installedIceProtection = installedIceProtectionChronicle(
    event,
    context,
  );
  if (installedIceProtection) {
    if (payload.runnerRootTrashResult === "attempted")
      appendOutcome(installedIceProtection);
    else replaceTitle(installedIceProtection);
  }
  const virusRemovalTitle = selectiveVirusRemovalChronicle(event, context);
  const runAction = opening?.reserved
    ? reservedRunActionReceipt(event, context, opening)
    : additionalRun;
  const pair = aubreyRunPairChronicle(
    event, context, actionType === "resolve_choice" && !!(detail?.title || explicitTitle),
  );
  if (pair?.title) replaceTitle(pair.title);
  const sabotageTitle = counterSabotageChronicle(event, context);
  if (sabotageTitle) replaceTitle(sabotageTitle);
  const hostedOperation = hostedOperationChronicle(event, context);
  const recallTitle = runnerTitleRecallChronicle(event, context, hostedOperation.play);
  const countertrace = paidBreakCountertraceChronicle(event, context);
  if (countertrace.title) replaceTitle(countertrace.title);
  if (countertrace.cleanup) appendOutcome(countertrace.cleanup);
  const operationTitle = recallTitle ?? hostedOperation.title ??
    (hostedOperation.play && translate("details.scoreHostOperationsPlayed", hostedOperation.play));
  if (operationTitle) replaceTitle(operationTitle);
  if (hostedOperation.cleanup.length)
    appendOutcome(hostedOperation.cleanup.join(" "));

  const paidHqReview = discardPriceHqChronicle(event, context);
  if (paidHqReview) replaceTitle(paidHqReview);
  if (searchTitle) {
    if (detail?.title) appendOutcome(searchTitle);
    else replaceTitle(searchTitle);
  }
  // A reaction window can replace the result, but the costs are already paid.
  if (breakerConsequences) result.title += breakerConsequences;
  const runRezSurcharge = runRezSurchargeChronicle(event, context, reportedRezPayment);
  if (runRezSurcharge) appendOutcome(runRezSurcharge);
  // A reaction may own the title while its settling action also paid for Link.
  const tracePayment = traceLinkPaymentChronicle(
    event,
    context.cardPresentationsById,
    translate,
  );
  if (tracePayment) appendOutcome(tracePayment.text);
  const corpPayment = corpTracePaymentChronicle(
    event,
    context.cardPresentationsById,
    translate,
  );
  if (corpPayment) {
    if (payload.traceStep === "corp_bid") replaceTitle(corpPayment);
    else appendOutcome(corpPayment);
  }
  result = chronicleEventSupplement(
    event,
    result,
    context,
    reportedHostedEffectId === undefined
      ? mergedEffects
      : mergedEffects.filter(
          (effect) => effect.effectId !== reportedHostedEffectId,
        ),
    {
      viewerSide: side,
      actorSubject: subject,
      faceupHqDiscards,
      reportedSourceTrash: reportedSourceTrash || tracePayment?.reportsSourceTrash === true,
      reportedDrawTax: reportedDrawTax === true,
      rezPaymentPresentedInTitle: reportedRezPayment || runRezSurcharge !== undefined,
      ...(reportedInstallCost !== undefined ? { reportedInstallCost } : {}),
      ...(runAction ? { runActionReceipt: runAction } : {}),
      ...(temporaryGrant ? { temporaryGrant } : {}),
      ...(opening && payload.serverId ? { runStartServerId: payload.serverId } : {}),
      ...(opening?.roll ? { runStartRoll: opening.roll } : {}),
      ...(runStartTollOffer ? { runStartTollOffer } : {}),
      replaceGenericTitle:
        result.hasProjectedOutcome === false ||
        (titleKey === "event.abilityUsed" && !explicitTitle && !publicityTitle && !detail?.title),
    },
  );
  if (payload.resourceSacrificeRemoteRun?.stage === "paid")
    replaceTitle(
      chronicleResourceSacrificeRemoteRun(payload, context).join(" "),
    );
  if (
    payload.resourceSacrificeRemoteRun?.stage === "spent" &&
    actionType !== "start_run"
  )
    appendOutcome(
      chronicleResourceSacrificeRemoteRun(payload, context).join(" "),
    );
  if (payload.traceHardware?.step === "stopped")
    appendOutcome(hardwareRunEnd(
      payload.traceHardware, context.cardPresentationsById, translate, context.runGroupServerId,
    ));
  if (runStartEncounter) appendOutcome(runStartEncounter);
  if (payload.runBecameSuccessful && !pair && !payload.fortSequenceResult && runStartDecision(payload))
    appendOutcome(translate("details.fortSequenceSuccess"));
  if (payload.corpDrawFromBottom === true) appendOutcome(translate("details.corpDrawFromBottom"));
  if (actionType === "rez_card" || actionType === "rez_ice") {
    const reduction = positiveIntegerValue(payload.rezCostReductionAmount);
    const rawSources = stringValue(payload.rezCostReductionSourceDefinitionIds);
    const sources = [...new Set(rawSources?.split(",") ?? [])].flatMap(
      (raw) => {
        const id = cardDefinitionIdValue(Number(raw));
        const title = publicCardTitle(id, context.cardPresentationsById);
        return title ? [title] : [];
      },
    );
    if (reduction && sources.length)
      result.title = `${result.title} ${translate("details.rezDiscountApplied", { sources: sources.join(", "), amount: reduction })}`;
    const blocked =
      stringValue(payload.rezSameNameDiscountBlockedSourceDefinitionIds)
        ?.split(",")
        .flatMap((raw) => {
          const id = cardDefinitionIdValue(Number(raw));
          const title = publicCardTitle(id, context.cardPresentationsById);
          return title ? [title] : [];
        }) ?? [];
    if (blocked.length)
      result.title = `${result.title} ${translate("details.rezSameNameDiscountBlocked", { sources: [...new Set(blocked)].join(", ") })}`;
  }
  if (virusRemovalTitle)
    replaceTitle(actionType === "resolve_choice" && result.hasProjectedOutcome &&
      Number(payload.selectiveVirusRemovalCount) > 0
        ? `${virusRemovalTitle} ${result.title}`
        : virusRemovalTitle);
  const serviceDetails = archiveServiceChronicle(event, context);
  if (serviceDetails.length)
    appendOutcome(serviceDetails.join(" "));
  if (pair?.outcomes.length) appendOutcome(pair.outcomes.join(" "));
  if (!pair && !payload.fortSequenceResult && opening?.ended && opening.roll?.dieRoll !== 3)
    appendOutcome(translate(
      payload.runBecameSuccessful ? "details.activatedRunCompleted" : "details.runEnded",
    ));
  if (operationAllocation) appendOutcome(operationAllocation);
  const choice = payload.corpDrawChoiceOpened;
  if (choice) {
    const titleFor = (id: number) => requirePublicCardTitle(id, context.cardPresentationsById);
    const title = titleFor(choice.sourceDefinitionId);
    const source = choice.drawSourceDefinitionId &&
      !(actionType === "play_operation" && choice.drawSourceDefinitionId === payload.cardDefinitionId)
      ? titleFor(choice.drawSourceDefinitionId) + " · " + title : title;
    const prompt = translate("details.corpDrawPending", { source, count: choice.count });
    if (actionType === "mandatory_draw" || actionType === "draw_card") {
      replaceTitle(prompt);
      result.cardDefinitionId = choice.sourceDefinitionId;
      result.cardTitle = title;
    } else appendOutcome(prompt);
  }
  const storedAccessTrash = storedAccessTrashChronicle(event,context);
  if (storedAccessTrash) appendOutcome(storedAccessTrash);
  const programmeDetails = runnerConnectionProgrammeChronicle(event, context);
  if (programmeDetails.length)
    appendOutcome(programmeDetails.join(" "));
  // The run ends after the access, including stolen points and trash costs.
  if (virus === "result") boundBrokenIceVirusCounterOutcome(payload);
  if (virus === "choice") {
    const count = positiveIntegerValue(payload.brokenIceVirusCounterCandidateCount);
    if (!count) throw Error("chronicle_virus_counter_candidates_missing");
    const outcome = translate("details.virusTargetChoice", { count });
    appendOutcome(actor === "runner" && result.hasProjectedOutcome !== false
      ? outcome
      : translate("details.compactForSide", {
          subject: semanticChronicleSubject("runner", side, actor === "runner" && isAi, translate), result: outcome,
        }));
  }
  const replacement = drawReplacementChronicle(payload, context.cardPresentationsById, translate);
  if (replacement) {
    const standalone = result.hasProjectedOutcome === false;
    const resolved = replacement.resolvedEffect
      ? formatSemanticChronicleEffect(event, replacement.resolvedEffect, side, translate, context.cardPresentationsById).title
      : replacement.resolved;
    if (resolved) replaceTitle(standalone ? resolved : resolved + " · " + result.title);
    if (replacement.opened) appendOutcome(replacement.opened);
    if (standalone) {
      result.actor = "runner";
      result.category = "card";
      result.chips = [translate("side.runner")];
      result.groupLabel = translate("group.card");
    }
    if (!result.cardDefinitionId) {
      result.cardDefinitionId = replacement.sourceDefinitionId;
      result.cardTitle = replacement.source;
      delete result.cardText;
      result.cardDetailLines = [];
    }
    result.visibility = "public";
    if (result.importance === "normal") result.importance = "important";
  }
  if (
    entryContinuation &&
    !detail && !actionUse && !result.description && !mergedEffects.length &&
    (payload.runDestination === undefined ||
      (payload.runDestination === "ice" &&
        payload.runPhase === "encounter_ice" &&
        payload.serverId === payload.encounterTaxServerId)) &&
    (payload.result !== "ended" || payload.encounterTaxPaid === 0) &&
    result.title === title
  ) result.coveredByEncounterTax = true;
  if (event.receiptOrder && actionUse && !context.resultListOwnsAction) result.hasProjectedOutcome = true;
  return chronicleTurnNarration(result, side, context, translate);
}
