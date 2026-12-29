import { publicCardTitle } from "../../cards/public-card-presentation";
import { readRunRewind, runRewindPresentationMissing } from "./chronicle-run-rewind";
import type { ChoiceEvent } from "./resolved-choices";
import { accessRigItem } from "./access-rig-trash";
import { traceHardwareSelection } from "./trace-hardware";
import { breakCostReceiptProblem } from "./breaker-payment";
import { germanChronicleTranslate } from "./german-chronicle";
import { visibleCardFields } from "./card-details";
import type { ChronicleContext, ChronicleItem, ChronicleViewer } from "./types";
import { formatSemanticChronicleEvent } from "./localized-event";
import type { EventFacts, EventDraft } from "./event-facts";
import { ensurePeriod, uniqueChips } from "./wording";
import { groupLabelFor } from "./grouping";
import { applyCounterDetails } from "./counters";
import { applyInstallationDetails } from "./installation";
import { citySurveillanceChronicleDetails } from "./card-summary";

export function formatChronicleEvent(
  event: ChoiceEvent,
  side: ChronicleViewer,
  context: Omit<ChronicleContext, "side"> = {},
): ChronicleItem {
  const normalized = { ...context, translate: context.translate ?? germanChronicleTranslate };
  const t = normalized.translate;
  if (
    breakCostReceiptProblem(event, {
      cardPresentationsById: normalized.cardPresentationsById,
    })
  ) {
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
  if (rewind === "invalid" || (rewind && runRewindPresentationMissing(rewind, id => publicCardTitle(id, normalized.cardPresentationsById)))) {
    return {
      id: String(event.eventId), category: "system", importance: "important",
      visibility: "redacted", diagnostic: "rewind-receipt-invalid",
      hasProjectedOutcome: true, title: t("details.rewindReceiptInvalid"),
      chips: [], cardDetailLines: [], groupLabel: t("category.system"),
    };
  }
  const action = event.publicPayload.actionType ?? event.type;
  const rig = accessRigItem(event, normalized.cardPresentationsById, t, normalized.runGroupServerId);
  if (rig) return action === "resolve_choice" ? { ...rig, hasProjectedOutcome: true } : rig;
  const hardware = traceHardwareSelection(event, normalized);
  if (hardware) return action === "resolve_choice" ? { ...hardware, hasProjectedOutcome: true } : hardware;
  return formatSemanticChronicleEvent(event, side, normalized);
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
