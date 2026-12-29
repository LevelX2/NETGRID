import { publicCardTitle } from "../../cards/public-card-presentation";
import { readRunRewind, runRewindPresentationMissing } from "./chronicle-run-rewind";
import { hasCreditDecision, hasChoiceSummary, ownOutcomes, type ChoiceEvent } from "./resolved-choices";
import { isAccessInstalledTrashPayload } from "./chronicle-access-trash";
import { accessRigItem } from "./access-rig-trash";
import { traceHardwareSelection } from "./trace-hardware";
import { cardRunOpening } from "./card-run-opening";
import { isNegativeBreakerTrash } from "./accessed-ice-installation";
import { hasRunPaymentContext } from "./run-credit-payment";
import { isPaymentSupport } from "./payment-support";
import {
  breakerPause,
  hasPumpDebt,
  breakCostReceiptProblem,
} from "./breaker-payment";
import { germanChronicleTranslate } from "./german-chronicle";
import { visibleCardFields } from "./card-details";
import type { ChronicleContext, ChronicleItem, ChronicleViewer } from "./types";
import { formatSemanticChronicleEvent } from "./localized-event";
import { prepareEvent, type EventFacts, type EventDraft } from "./event-facts";
import { successfulRunCreditLossChronicleSummary } from "./access";
import { ensurePeriod, phrase, uniqueChips } from "./wording";
import { groupLabelFor } from "./grouping";
import { describeAction } from "./actions";
import { applyCounterDetails } from "./counters";
import { applyInstallationDetails } from "./installation";
import { citySurveillanceChronicleDetails } from "./card-summary";

export function formatChronicleEvent(
  event: ChoiceEvent,
  side: ChronicleViewer,
  context: Omit<ChronicleContext, "side"> = {},
): ChronicleItem {
  if (
    breakCostReceiptProblem(event, {
      cardPresentationsById: context.cardPresentationsById,
    })
  ) {
    const t = context.translate ?? germanChronicleTranslate;
    return {
      id: String(event.eventId),
      category: "system",
      importance: "important",
      visibility: "redacted",
      diagnostic: "break-cost-invalid",
      hasProjectedOutcome: true,
      title: t("panel.sequenceInvalid", { eventId: event.eventId }),
      chips: [],
      cardDetailLines: [],
      groupLabel: t("category.system"),
    };
  }
  const rewind = readRunRewind(event);
  if (rewind === "invalid" || (rewind && runRewindPresentationMissing(rewind, id => publicCardTitle(id, context.cardPresentationsById)))) {
    const t = context.translate ?? germanChronicleTranslate;
    return {
      id: String(event.eventId), category: "system", importance: "important",
      visibility: "redacted", diagnostic: "rewind-receipt-invalid",
      hasProjectedOutcome: true, title: t("details.rewindReceiptInvalid"),
      chips: [], cardDetailLines: [], groupLabel: t("category.system"),
    };
  }
  const action = event.publicPayload.actionType ?? event.type;
  const rig = accessRigItem(event, context.cardPresentationsById, context.translate, context.runGroupServerId);
  if (rig) return action === "resolve_choice" ? { ...rig, hasProjectedOutcome: true } : rig;
  const hardware = traceHardwareSelection(event, context);
  if (hardware) return action === "resolve_choice" ? { ...hardware, hasProjectedOutcome: true } : hardware;
  const opening = context.translate ? undefined : cardRunOpening(event);
  if (
    context.translate || readRunRewind(event) !== undefined || action === "resolve_choice" ||
    (Array.isArray(event.publicPayload.chronicleParts) && event.publicPayload.chronicleParts.some(part => part?.receipt?.kind === "drawInstall" || part?.receipt?.kind === "completionDraw")) ||
    event.publicPayload.drawTaxDecision !== undefined || hasCreditDecision(event) || hasChoiceSummary(event) ||
    action === "draw_card" || action === "mandatory_draw" || action === "repair_card" ||
    (action === "break_subroutine" &&
      event.publicPayload.breakerCreditsPaid !== undefined) ||
    isAccessInstalledTrashPayload(event.publicPayload) ||
    hasRunPaymentContext(event) ||
    opening?.reserved || opening?.runOnly || opening?.bonus || opening?.roll || opening?.ended ||
    (opening && event.publicPayload.amounts?.temporaryRunCredits !== undefined) ||
    event.publicPayload.resolvedEffects?.some(e =>
      isNegativeBreakerTrash(e) || e.lastCorpScoredPoints !== undefined) ||
    ownOutcomes(event).badPublicityTradeResolved === true ||
    event.publicPayload.fortSequenceStart !== undefined ||
    event.publicPayload.fortSequenceResult?.stage === "unavailable" ||
    event.publicPayload.bonusRunDecline !== undefined ||
    event.publicPayload.requiredInstallRun === "start" ||
    event.publicPayload.runnerEndRunPairReceipt !== undefined ||
    event.publicPayload.runnerEndRunPairCompleted === true ||
    event.publicPayload.runStartSelfIceMoved === true ||
    event.publicPayload.runSpendLimitOffer !== undefined ||
    event.publicPayload.runSpendLimitRequest !== undefined ||
    event.publicPayload.runSpendLimitDeclaration !== undefined ||
    event.publicPayload.runStartWindowPassed !== undefined ||
    event.publicPayload.runStartReorder !== undefined ||
    event.publicPayload.runStartReorderWindow !== undefined ||
    event.publicPayload.runStartIceMovement !== undefined ||
    event.publicPayload.runStartStrength !== undefined ||
    event.publicPayload.runStartRedirectRunId !== undefined ||
    event.publicPayload.encounterTaxServerId !== undefined ||
    (action === "jack_out" &&
      (event.publicPayload.jackOutIcePosition !== undefined ||
        event.publicPayload.jackOutBeforeAccess === true)) ||
    event.publicPayload.runStartLossApplied !== undefined ||
    event.publicPayload.runStartAdvanceGrantedCredits !== undefined ||
    isPaymentSupport(event) ||
    hasPumpDebt(event) ||
    event.publicPayload.runnerRunEnded === true ||
    event.publicPayload.fangRunEnded === true ||
    event.publicPayload.traceHardware?.step === "stopped" ||
    event.publicPayload.traceStep === "program_trash" ||
    event.publicPayload.abilityId === "pay_to_remove_run_lock" ||
    event.publicPayload.hiddenZoneAction === "breaker_reaction_declined" ||
    event.publicPayload.hiddenZoneAction === "aardvark_rez_trash_worm" ||
    (event.publicPayload.imminentEventType === "runner_installed_trash" &&
      event.publicPayload.trashPreventionCauseDefinitionId !== undefined) ||
    breakerPause(action, event.publicPayload)
  )
    return formatSemanticChronicleEvent(event, side, {
      ...context,
      translate: context.translate ?? germanChronicleTranslate,
    });
  const { facts, item } = prepareEvent(event, side, context);
  const { payload, actor, actionUse, subject, label, turnNumber, turnSide } =
    facts;
  const successfulRunCreditLoss = successfulRunCreditLossChronicleSummary(
    payload,
    item.cardTitle,
    context.cardPresentationsById,
  );
  if (successfulRunCreditLoss) {
    return {
      id: String(event.eventId),
      category: "economy",
      importance: "important",
      visibility: "public",
      ...(actor ? { actor } : {}),
      ...(actionUse ? { actionUse } : {}),
      title: ensurePeriod(phrase(subject, successfulRunCreditLoss.title)),
      description: ensurePeriod(successfulRunCreditLoss.description),
      chips: uniqueChips([...item.chips, ...successfulRunCreditLoss.chips]),
      cardDefinitionId: successfulRunCreditLoss.cardDefinitionId,
      cardTitle: successfulRunCreditLoss.sourceTitle,
      cardDetailLines: item.cardDetailLines,
      groupLabel: groupLabelFor(
        "run",
        actor,
        label,
        successfulRunCreditLoss.serverLabel,
        turnNumber,
        turnSide,
      ),
    };
  }
  describeAction(facts, item);
  return finishEvent(facts, item);
}

function finishEvent(facts: EventFacts, item: EventDraft): ChronicleItem {
  const {
    actionType,
    payload,
    effect,
    side,
    event,
    actor,
    actionUse,
    label,
    serverLabel,
    turnNumber,
    turnSide,
  } = facts;
  applyCounterDetails(facts, item);
  if (actionType === "install_card") applyInstallationDetails(facts, item);
  if (effect.sentence && !item.description) item.description = effect.sentence;

  const citySurveillanceDetails = citySurveillanceChronicleDetails(
    payload,
    side,
  );
  if (citySurveillanceDetails) {
    if (actionType !== "resolve_choice") {
      item.description = item.description
        ? `${item.description} ${citySurveillanceDetails.sentence}`
        : citySurveillanceDetails.sentence;
      item.chips.push(...citySurveillanceDetails.chips);
    }
    if (citySurveillanceDetails.tagsAdded > 0 && item.importance === "normal")
      item.importance = "important";
  }

  return {
    id: String(event.eventId),
    category: item.category,
    importance: item.importance,
    visibility: item.visibility,
    ...(item.icon ? { icon: item.icon } : {}),
    ...(actor ? { actor } : {}),
    ...(actionUse ? { actionUse } : {}),
    title: ensurePeriod(item.title),
    ...(item.description
      ? { description: ensurePeriod(item.description) }
      : {}),
    chips: uniqueChips(item.chips.filter(Boolean)),
    ...visibleCardFields(item.visibility, item),
    groupLabel: groupLabelFor(
      item.category,
      actor,
      label,
      serverLabel,
      turnNumber,
      turnSide,
    ),
  };
}
