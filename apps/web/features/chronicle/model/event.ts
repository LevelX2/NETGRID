import { RunPaymentScope, runDecisionPaymentProblem } from "./run-credit-payment";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { readRunRewind, runRewindPresentationMissing } from "./chronicle-run-rewind";
import { hasRevealedStackInstallClaim, type ChoiceEvent } from "./resolved-choices";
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
import { hasStackInspectionPrimary, formatChronicleResultList, formatExposureReaction, stackInspectionLocalActionUse, revealedStackInstallLocalActionUse, hasChosenExposureClaim, hasHqBreachExposureClaim, chosenExposureLocalActionUse, hasAgendaPurgeClaim, agendaPurgeLocalActionUse, agendaPurgePaymentRows, localResultOwners, localResultPresentation } from "./result-list";
import { chronicleSequencePresentation } from "./sequence-presentation";

export function formatChronicleEvent(
  event: ChoiceEvent,
  side: ChronicleViewer,
  context: Omit<ChronicleContext, "side"> = {},
): ChronicleItem {
  const normalized = { ...context, translate: context.translate ?? germanChronicleTranslate,
    runPayments: context.runPayments ?? new RunPaymentScope() };
  const t = normalized.translate;
  const paymentProblem = runDecisionPaymentProblem(event, normalized.runPayments);
  if (paymentProblem) return {
    id:String(event.eventId),category:"system",importance:"important",visibility:"redacted",
    diagnostic:paymentProblem,hasProjectedOutcome:true,
    title:t("panel.sequenceInvalid",{eventId:event.eventId}),chips:[],cardDetailLines:[],groupLabel:t("category.system"),
  };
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
  // The legacy direct primary is also presented by the same Shared/list
  // owner. A single-event caller cannot manufacture a missing predecessor.
  // Panel already passes its established projection and renders each list separately.
  if (!event.stackInspectionPrimaryHandled && hasStackInspectionPrimary(event)) {
    const sequence = chronicleSequencePresentation([event], normalized.cardPresentationsById);
    const claims = sequence.resultLists.claimsByEvent.get(event.eventId);
    const plans = (sequence.resultLists.listsByAnchor.get(event.eventId) ?? []).filter(plan =>
      plan.steps[0]?.step.part === claims?.inspectionPrimary);
    if (plans.length !== 1 || !claims?.inspectionPrimary) {
      const actionUse=stackInspectionLocalActionUse(event,t);
      // The normal semantic owner may format independent facts, but the
      // presentation copy has already marked the rejected inspection primary
      // as handled. It cannot reconstruct an inspection list from flat aliases.
      const ordinary=formatSemanticChronicleEvent(sequence.present(event),side,normalized);
      return {
        id:String(event.eventId),category:"system",importance:"important",visibility:"redacted",
        diagnostic:"stack-inspection-invalid",hasProjectedOutcome:true,
        title:t("panel.sequenceInvalid",{eventId:event.eventId}),chips:[],cardDetailLines:[],groupLabel:t("category.system"),
        ...(actionUse && {actionUse}),
        ...(!ordinary.diagnostic && ordinary.hasProjectedOutcome===true && {description:ordinary.title}),
        ...(!ordinary.diagnostic && ordinary.resultLines?.length && {resultLines:ordinary.resultLines}),
      };
    }
    const plan = plans[0]!;
    const item = formatChronicleResultList(plan,normalized.cardPresentationsById,t);
    const localContinuationAction=action==="resolve_choice" ? stackInspectionLocalActionUse(event,t) : undefined;
    const ordinary = formatSemanticChronicleEvent(sequence.present(event),side,{
      ...normalized,...(plan.ownsAction && {resultListOwnsAction:true,resultListSourceDefinitionId:plan.sourceDefinitionId}),
      ...(plan.ownsInstallation && {resultListInstallationSourceDefinitionId:plan.sourceDefinitionId}),
      ...(action==="resolve_choice" && {actionUse:localContinuationAction??null}),
    });
    // A standalone inspection continuation cannot inherit an earlier paid
    // action from its formatting context, even when its own claim is valid.
    if (action==="resolve_choice") {
      if (localContinuationAction) ordinary.actionUse=localContinuationAction;
      else delete ordinary.actionUse;
    }
    if (ordinary.diagnostic) return ordinary;
    // A real installation or other independent action remains the primary
    // action; the actual inspection rows are appended instead of replacing it.
    if (!plan.ownsAction && action !== "resolve_choice")
      return {...ordinary,...(item.actionUse && !ordinary.actionUse && {actionUse:item.actionUse}),resultLines:[...(ordinary.resultLines??[]),...(item.resultLines??[])]};
    if (ordinary.hasProjectedOutcome === true)
      return {...ordinary,...(item.actionUse && !ordinary.actionUse && {actionUse:item.actionUse}),resultLines:[...(ordinary.resultLines??[]),...(item.resultLines??[])]};
    return {...item,...(ordinary.actionUse && !item.actionUse && {actionUse:ordinary.actionUse})};
  }
  const chosenExposure = !event.chosenExposurePrimaryHandled && hasChosenExposureClaim(event);
  const agendaPurge = !event.agendaPurgePrimaryHandled && hasAgendaPurgeClaim(event);
  const owners=localResultOwners(event,false);
  if (owners.length || agendaPurge || chosenExposure || (!event.revealedStackInstallPrimaryHandled && hasRevealedStackInstallClaim(event.publicPayload))) {
    const sequence = chronicleSequencePresentation([event], normalized.cardPresentationsById);
    const claims = sequence.resultLists.claimsByEvent.get(event.eventId);
    const local=localResultPresentation(event,claims,owners,t,normalized.cardPresentationsById);
    const plan = sequence.resultLists.listsByAnchor.get(event.eventId)?.find(list =>
      list.steps[0]?.step.part === (local ? local.part : agendaPurge ? claims?.agendaPurgePrimary : chosenExposure ? claims?.chosenExposurePrimary : claims?.revealedStackPrimary));
    const currentAction = local ? local.actionUse : (agendaPurge ? agendaPurgeLocalActionUse : chosenExposure ? chosenExposureLocalActionUse : revealedStackInstallLocalActionUse)(event,t);
    const breachPrimary=chosenExposure && hasHqBreachExposureClaim(event);
    const ordinary = formatSemanticChronicleEvent(sequence.present(event),side,{
      ...normalized,resultListOwnsAction:!breachPrimary && !(agendaPurge && !plan && action==="score_agenda"),actionUse:currentAction??null,
      ...(claims?.actionSourceDefinitionId && {resultListSourceDefinitionId:claims.actionSourceDefinitionId}),
    });
    if (currentAction) ordinary.actionUse=currentAction;
    else delete ordinary.actionUse;
    if (!plan && breachPrimary && claims?.chosenExposurePrimary?.receipt.kind==="exposure" && claims.chosenExposurePrimary.receipt.phase==="breachClosed") return ordinary;
    const independentReaction = sequence.resultLists.reactionByEvent.get(event.eventId);
    const reactionItem = independentReaction ? formatExposureReaction(independentReaction,normalized.cardPresentationsById,t) : undefined;
    const independentPayment=!plan ? agendaPurge&&(!local||local.owner.kind==="directStackInstall")
      ? agendaPurgePaymentRows(event,t) : local?.rows()??[] : [];
    if (!plan) return {
      id:String(event.eventId),category:"system",importance:"important",visibility:"redacted",
      diagnostic:local?.owner.diagnostic??(agendaPurge?"agenda-purge-invalid":chosenExposure?"chosen-exposure-invalid":"revealed-stack-install-invalid"),hasProjectedOutcome:true,
      title:t("panel.sequenceInvalid",{eventId:event.eventId}),chips:[],cardDetailLines:[],groupLabel:t("category.system"),
      ...(currentAction && {actionUse:currentAction}),
      ...(!ordinary.diagnostic && (ordinary.hasProjectedOutcome===true || (breachPrimary && currentAction) || local?.describesSource() || (agendaPurge && action==="score_agenda")) && {description:ordinary.title}),
      ...((reactionItem || independentPayment.length || (!ordinary.diagnostic && ordinary.resultLines?.length)) && {resultLines:[
        ...independentPayment,
        ...(reactionItem ? [{key:"exposure:reaction",text:reactionItem.title,cardDefinitionIds:reactionItem.cardDefinitionId===undefined?[]:[reactionItem.cardDefinitionId]}] : []),
        ...(!ordinary.diagnostic ? ordinary.resultLines??[] : []),
      ]}),
    };
    const item = formatChronicleResultList(plan,normalized.cardPresentationsById,t);
    return {...item,...(currentAction && {actionUse:currentAction}),
      resultLines:[...(item.resultLines??[]),
        ...(!ordinary.diagnostic && (ordinary.hasProjectedOutcome===true || (breachPrimary && currentAction)) ? [{
          key:agendaPurge?"agendaPurge:local":chosenExposure?"exposure:local":"stackReveal:local",text:ordinary.title,
          cardDefinitionIds:ordinary.cardDefinitionId===undefined ? [] : [ordinary.cardDefinitionId],
        },...(ordinary.resultLines??[])] : [])],
    };
  }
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
