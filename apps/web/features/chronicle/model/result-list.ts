import {
  isCardDefinitionId,
  type CardDefinitionId,
  type ChronicleSequence,
  type ChronicleStep,
  type MatchEventId,
  type PublicGameEvent,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { chronicleServerLabel, exposedInstalledPosition } from "./chronicle-public-location";
import type { ChronicleItem, ChronicleResultLine, ChronicleTranslate } from "./types";
import type { ChoiceEvent } from "./resolved-choices";
import { actionUseFromPayload } from "./action-use";
import { simpleBoundEffectKey } from "./event-supplements";

/** A list is a presentation of already accepted Shared steps, never a second
 * grouping pass. Its public result contributors claim exact local slots. */
export type ResultListPlan = {
  sourceDefinitionId: CardDefinitionId;
  owner: ChronicleStep["part"]["owner"];
  anchor: PublicGameEvent;
  startId: number;
  ownsAction: boolean;
  steps: { step: ChronicleStep; event: PublicGameEvent }[];
};
type Claims = {
  effectIds: Set<number>;
  measurementIndexes: Set<number>;
  exposure: boolean;
  freeMaintenance: boolean;
  ownsAction: boolean;
  actionSourceDefinitionId?: CardDefinitionId;
};
const createClaims = (): Claims => ({
  effectIds: new Set(), measurementIndexes: new Set(), exposure: false,
  freeMaintenance: false, ownsAction: false,
});

function exactEffect(event: PublicGameEvent, id: number) {
  return event.publicPayload.resolvedEffects?.find(effect => effect.effectId === id);
}
function supported(step: ChronicleStep, event: PublicGameEvent) {
  const receipt = step.part.receipt;
  if (receipt.kind === "exposure" || receipt.kind === "freeMaintenance") return true;
  if (receipt.kind !== "effect") return false;
  const effect = exactEffect(event, receipt.effectId);
  return !!effect && !!simpleBoundEffectKey(effect) && typeof effect.amount === "number" &&
    Number.isSafeInteger(effect.amount) && effect.amount >= 0;
}
export function chronicleResultListPresentation(
  events: readonly PublicGameEvent[], sequences: readonly ChronicleSequence[],
) {
  const byId = new Map(events.map(event => [event.eventId, event]));
  const listsByAnchor = new Map<MatchEventId, ResultListPlan[]>();
  const claimsByEvent = new Map<MatchEventId, Claims>();
  const reactionByEvent = new Map<MatchEventId, PublicGameEvent>();
  for (const sequence of sequences) {
    if (sequence.condition !== "continuous" || !sequence.anchor) continue;
    const first = sequence.steps[0]!;
    if (!isCardDefinitionId(first.part.sourceDefinitionId)) continue;
    const anchor = byId.get(sequence.anchor.eventId);
    if (!anchor) continue;
    const bound = sequence.steps.flatMap(step => {
      const event = byId.get(step.event.eventId);
      return event && supported(step, event) ? [{ step, event }] : [];
    });
    // Do not partly adopt an unsupported sequence or consume unproven facts.
    if (bound.length !== sequence.steps.length) continue;
    const action = anchor.publicPayload.actionType ?? anchor.type;
    const source = action === "activated_card_ability" ? anchor.publicPayload.sourceDefinitionId
      : anchor.publicPayload.cardDefinitionId;
    const ownsAction = first.part.owner === anchor.publicPayload.actor &&
      first.part.sourceDefinitionId === source &&
      (action === "play_event" || action === "play_operation" || action === "activated_card_ability");
    const plan: ResultListPlan = {
      sourceDefinitionId: first.part.sourceDefinitionId, owner: first.part.owner,
      anchor, startId: first.part.startId, ownsAction, steps: bound,
    };
    const anchored = listsByAnchor.get(anchor.eventId) ?? [];
    anchored.push(plan);
    listsByAnchor.set(anchor.eventId, anchored);
    for (const { step, event } of bound) {
      const claims = claimsByEvent.get(event.eventId) ?? createClaims();
      const receipt = step.part.receipt;
      if (step.part.step === 0 && ownsAction) {
        claims.ownsAction = true;
        claims.actionSourceDefinitionId = plan.sourceDefinitionId;
      }
      if (receipt.kind === "effect") claims.effectIds.add(receipt.effectId);
      if (receipt.kind === "freeMaintenance") {
        claims.freeMaintenance = true;
        for (const id of receipt.effectIds) claims.effectIds.add(id);
      }
      if (receipt.kind === "exposure") {
        claims.exposure = true;
        if (receipt.measurementIndex !== undefined) claims.measurementIndexes.add(receipt.measurementIndex);
        if (event.publicPayload.exposePreventionDecision === "rez" || event.publicPayload.exposePreventionDecision === "use")
          reactionByEvent.set(event.eventId, event);
      }
      claimsByEvent.set(event.eventId, claims);
    }
  }
  function present(event: ChoiceEvent): ChoiceEvent {
    const claims = claimsByEvent.get(event.eventId);
    if (!claims) return event;
    const payload = { ...event.publicPayload };
    if (claims.effectIds.size && Array.isArray(payload.resolvedEffects))
      payload.resolvedEffects = payload.resolvedEffects.filter(effect => !claims.effectIds.has(effect.effectId));
    if (claims.measurementIndexes.size && Array.isArray(payload.iceMeasurementChanges)) {
      const remaining = payload.iceMeasurementChanges.filter((_, i) => !claims.measurementIndexes.has(i));
      if (remaining.length) payload.iceMeasurementChanges = remaining;
      else delete payload.iceMeasurementChanges;
    }
    if (claims.freeMaintenance) {
      delete payload.freeMaintenanceOpened;
      delete payload.freeMaintenanceResolved;
      delete payload.freeMaintenanceTargetDefinitionId;
    }
    if (claims.exposure) {
      // Only the original expose marker/coordinates are claimed. Other
      // effects, unrelated payments and independent decisions are untouched.
      if (payload.hiddenZoneAction === "expose_prevention_choice" ||
          payload.hiddenZoneAction === "expose_installed_card_review" ||
          payload.hiddenZoneAction === "expose_installed_card_finish") {
        delete payload.hiddenZoneAction;
        delete payload.publicRevealDefinitionId;
        delete payload.publicRevealKind;
        delete payload.revealKind;
        delete payload.exposedServerId;
        delete payload.exposedServerLabel;
        delete payload.exposedArea;
        delete payload.exposedIndex;
      }
    }
    return { ...event, publicPayload: payload };
  }
  return { listsByAnchor, claimsByEvent, reactionByEvent, present };
}

function cardName(id: CardDefinitionId | undefined, cards: PublicCardPresentationsById | undefined, t: ChronicleTranslate) {
  return publicCardTitle(id, cards) ?? t("card.unknown");
}
function effectText(effect: PublicResolvedGameEffect, owner: ResultListPlan["owner"], t: ChronicleTranslate) {
  const key = simpleBoundEffectKey(effect);
  if (!key || effect.amount === undefined) throw Error("chronicle_result_effect_unbound");
  const result = t(`details.${key}`, {amount:effect.amount});
  return effect.side && effect.side !== owner
    ? t("details.compactForSide", { subject:t(`side.${effect.side}`), result }) : result;
}
/** Individual semantic formatters produce result lines; a question's stable
 * slot is replaced/removed by its bound answer, not by translated text. */
export function formatChronicleResultList(plan: ResultListPlan, cards: PublicCardPresentationsById | undefined, t: ChronicleTranslate): ChronicleItem {
  const source = cardName(plan.sourceDefinitionId, cards, t);
  const rows = new Map<string, ChronicleResultLine>();
  const add = (key: string, text: string, ids: CardDefinitionId[] = [], pending = false) =>
    rows.set(key, { key, text, cardDefinitionIds: ids, ...(pending && { pending:true }) });
  for (const {step, event} of plan.steps) {
    const receipt=step.part.receipt, p=event.publicPayload;
    const prefix = `${step.event.historyRevision}:${step.event.eventId}`;
    const addEffects = (ids: readonly number[]) => {
      for (const id of ids) {
        const effect=exactEffect(event,id);
        if (!effect) throw Error("chronicle_result_effect_missing");
        add(`${prefix}:effect:${id}`,effectText(effect,plan.owner,t));
      }
    };
    if (receipt.kind==="effect") addEffects([receipt.effectId]);
    if (receipt.kind==="freeMaintenance") {
      if (step.part.step===0 && typeof p.freeMaintenancePlayPaidCredits==="number" && p.freeMaintenancePlayPaidCredits>0)
        add(`${prefix}:play-cost`,t("resultList.paid",{amount:p.freeMaintenancePlayPaidCredits}));
      addEffects(receipt.effectIds);
      const key="freeMaintenance:choice";
      if(receipt.phase==="offered") add(key,t("resultList.maintenanceOpen"),[],true);
      else if(receipt.phase==="repaired") {
        const id=isCardDefinitionId(p.freeMaintenanceTargetDefinitionId)?p.freeMaintenanceTargetDefinitionId:undefined;
        add(key,t("resultList.maintenanceDone",{target:cardName(id,cards,t)}),id?[id]:[]);
      } else if(receipt.phase==="declined") add(key,t("resultList.maintenanceDeclined"));
    }
    if(receipt.kind==="exposure") {
      if(step.part.step===0 && typeof p.exposureActivationPaidCredits==="number")
        add(`${prefix}:activation-cost`,t("resultList.paid",{amount:p.exposureActivationPaidCredits}));
      if(receipt.measurementIndex!==undefined) {
        const change=p.iceMeasurementChanges![receipt.measurementIndex]!;
        const disclosed=receipt.phase==="revealed" && isCardDefinitionId(p.publicRevealDefinitionId)
          ? p.publicRevealDefinitionId : change.targetDefinitionId;
        add(`${prefix}:measurement:${receipt.measurementIndex}`,
          t(change.status==="replaced"?"resultList.measurementReplaced":"resultList.measurementPrepared",{
            target:cardName(disclosed,cards,t),server:chronicleServerLabel(change.serverId,t),
            position:change.iceIndex+1,amount:change.amount>0?"+"+change.amount:"−"+Math.abs(change.amount),
          }),disclosed?[disclosed]:[]);
      }
      const key="exposure:result";
      if(receipt.phase==="prevention") add(key,t("resultList.exposureOpen"),[],true);
      else if(receipt.phase==="revealed") {
        const id=p.publicRevealDefinitionId as CardDefinitionId;
        const location=exposedInstalledPosition(p.exposedServerId as string,p.exposedArea as string,p.exposedIndex as number,t);
        add(key,t("resultList.exposed",{card:cardName(id,cards,t),location}),[id]);
        add("exposure:review",t("resultList.reviewOpen"),[],true);
      } else if(receipt.phase==="prevented") add(key,t("resultList.exposurePrevented"));
      else if(receipt.phase==="closed") rows.delete("exposure:review");
    }
  }
  const action=plan.anchor.publicPayload.actionType??plan.anchor.type;
  const actionUse=plan.ownsAction ? actionUseFromPayload(plan.anchor.publicPayload,t):undefined;
  return {
    id:`${plan.anchor.eventId}:results:${plan.startId}`, category:"card",importance:"normal",visibility:"public", actor:plan.owner,
    ...(actionUse ? {actionUse}:{}),title:t(plan.ownsAction && (action==="play_event"||action==="play_operation")?"resultList.played":plan.ownsAction && action==="activated_card_ability"?"resultList.activated":"resultList.source",{source}),
    cardDefinitionId:plan.sourceDefinitionId,cardTitle:source,cardDetailLines:[],chips:[],groupLabel:t("group.card"),
    resultLines:[...rows.values()],
  };
}

export function formatExposureReaction(event: PublicGameEvent,cards:PublicCardPresentationsById|undefined,t:ChronicleTranslate):ChronicleItem|undefined {
  const p=event.publicPayload, rez=p.exposurePreventionRez;
  const source=rez?.sourceDefinitionId??(isCardDefinitionId(p.sourceDefinitionId)?p.sourceDefinitionId:undefined);
  const paid=rez?.paidCredits??p.paidCredits;
  if(!isCardDefinitionId(source) || typeof paid!=="number" || !Number.isSafeInteger(paid) || paid<0)
    throw Error("chronicle_exposure_reaction_payment_unbound");
  const title=cardName(source,cards,t);
  return {id:`${event.eventId}:exposure-reaction`,category:"card",importance:"normal",visibility:"public",actor:"corp",
    title:t(rez?"resultList.preventionRez":"resultList.preventionPaid",{source:title,amount:paid}),
    cardDefinitionId:source,cardTitle:title,chips:[],cardDetailLines:[],groupLabel:t("group.card")};
}
