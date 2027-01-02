import {
  isCardDefinitionId, readPublicChroniclePart, readRevealedSearchInstallReceipt, readRevealedStackInstallReceipt, readStackInspectionReceipt, readChosenExposureReceipt, readScopeExposureReaction, readAgendaPurgeReceipt, readAgendaPurgePayment, readDirectStackInstallReturns, readDirectStackInstallPayment, readDirectStackInstallReceipt, readTemporaryProgramInstallReceipt, readTemporaryProgramInstallLocal, readTemporaryProgramInstallIndependentFacts, publicEventIdentity, samePublicEvent, type projectChronicleSequences,
  type TemporaryProgramInstallReceipt, type TemporaryProgramReturnResult, type CorpArchivesRecoveryReceipt,
  readCorpArchivesRecoveryReceipt, readCorpArchivesRecoveryIndependentFacts,
  readRunnerGripReturnReceipt, readRunnerGripReturnIndependentFacts,
  stripRunnerGripReturnPrimary,
  hasDirectHeapInstallPrimary, readDirectStackInstallIndependentFacts, stripDirectStackInstallPrimary,
  type CardDefinitionId,
  type DirectStackInstallTarget,
  type ChronicleStep,
  type MatchEventId,
  type PublicGameEvent,
  type PublicChroniclePart,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { chronicleServerLabel, exposedInstalledPosition } from "./chronicle-public-location";
import type { ChronicleActionUse, ChronicleItem, ChronicleResultLine, ChronicleTranslate } from "./types";
import { hasRevealedStackInstallClaim, hasCorpArchivesRecoveryClaim, hasCorpArchivesRecoveryEventClaim, hasRunnerGripReturnClaim, hasDirectHeapInstallClaim, hasDirectHeapInstallOwner, hasDirectStackInstallStackMarker, type ChoiceEvent } from "./resolved-choices";
import type { CardLanguage } from "../../settings/settings-model";
import { actionUseFromPayload, formatActionUse } from "./action-use";
import { revealedCardTitles } from "./detail-payload";
import { simpleBoundEffectKey } from "./event-supplements";
import { installPaymentText } from "./credit-payment";

/** A list is a presentation of already accepted Shared steps, never a second
 * grouping pass. Its public result contributors claim exact local slots. */
export type ResultListPlan = {
  sourceDefinitionId: CardDefinitionId;
  owner: ChronicleStep["part"]["owner"];
  anchor: PublicGameEvent;
  startId: number;
  ownsAction: boolean;
  /** The existing real installation entry already owns this public source. */
  ownsInstallation?: true;
  steps: { step: ChronicleStep; event: PublicGameEvent }[];
};
type Claims = {
  effectIds: Set<number>;
  measurementIndexes: Set<number>;
  exposure: boolean;
  chosenExposurePrimary?: PublicChroniclePart;
  agendaPurgePrimary?: PublicChroniclePart;
  directStackInstallPrimary?: PublicChroniclePart;
  temporaryProgramInstallPrimary?: PublicChroniclePart;
  corpArchivesRecoveryPrimary?: PublicChroniclePart;
  runnerGripReturnPrimary?: PublicChroniclePart;
  freeMaintenance: boolean;
  revealedSearchInstall: boolean;
  renderedSearchPrimary: boolean;
  inspectionPrimary?: PublicChroniclePart;
  revealedStackPrimary?: PublicChroniclePart;
  ownsAction: boolean;
  actionSourceDefinitionId?: CardDefinitionId;
};
const createClaims = (): Claims => ({
  effectIds: new Set(), measurementIndexes: new Set(), exposure: false,
  freeMaintenance: false, revealedSearchInstall: false, renderedSearchPrimary: false, ownsAction: false,
});

function exactEffect(event: PublicGameEvent, id: number) {
  return event.publicPayload.resolvedEffects?.find(effect => effect.effectId === id);
}
/** Recognise the scoped contract even when its current receipt is damaged. */
export function hasStackInspectionPrimary(event: PublicGameEvent) {
  // A searched card can start a separate inspection during installation.
  // Its effect slot belongs to that list, the parent retains the primary entry.
  if (event.publicPayload.drawInstallFromSearch === true &&
      event.publicPayload.drawInstallStatus === "installed") return false;
  return event.publicPayload.hiddenZoneAction === "p3_37_look_top_stack_take_matching" ||
    event.publicPayload.hiddenZoneAction === "stack_inspection_remainder";
}
export function hasStackInspectionClaim(event: PublicGameEvent) {
  return hasStackInspectionPrimary(event) || event.publicPayload.stackInspectionResults !== undefined ||
    (Array.isArray(event.publicPayload.chronicleParts) && event.publicPayload.chronicleParts.some(part=>part?.receipt?.kind==="stackInspection"));
}
/** An independently paid current action is a fact of the scoped event, not
 * a consequence of accepting the inspection receipt or a carried-over badge. */
export function stackInspectionLocalActionUse(event: PublicGameEvent, translate?: ChronicleTranslate) {
  const p=event.publicPayload;
  if (!hasStackInspectionClaim(event) || (p.actor!=="runner" && p.actor!=="corp") ||
      (p.actionType!==undefined && p.actionType!==event.type)) return;
  return actionUseFromPayload(p,translate);
}
export function revealedStackInstallLocalActionUse(event: PublicGameEvent, translate?: ChronicleTranslate) {
  const p=event.publicPayload;
  if (!hasRevealedStackInstallClaim(p) || (p.actor!=="runner" && p.actor!=="corp") ||
      (p.actionType!==undefined && p.actionType!==event.type)) return;
  return actionUseFromPayload(p,translate);
}
export function hasRevealedSearchInstallClaim(event: PublicGameEvent) {
  const p = event.publicPayload;
  return p.revealedSearchInstall === true || p.drawInstallFromSearch === true || (Array.isArray(p.chronicleParts) &&
    p.chronicleParts.some(part => part?.receipt?.kind === "revealedSearchInstall"));
}
function revealedSearchInstallPart(event: PublicGameEvent) {
  const claims = (Array.isArray(event.publicPayload.chronicleParts) ? event.publicPayload.chronicleParts : [])
    .filter(part => part?.receipt?.kind === "revealedSearchInstall");
  if (claims.length !== 1) return;
  const part = readPublicChroniclePart(claims[0]);
  const facts = part && readRevealedSearchInstallReceipt(event, part);
  return part && facts ? { part, facts, sourceTrashed: ownsSearchSourceTrash(event, facts) } : undefined;
}
function revealedSearchInstallRenderable(result: ReturnType<typeof revealedSearchInstallPart>, cards?: PublicCardPresentationsById, language?: CardLanguage) {
  if (!result || !cards) return !!result;
  const {part, facts} = result;
  const ids = [facts.sourceDefinitionId, ...(part.step === 1 ? facts.foundDefinitionIds : []),
    ...("targetDefinitionId" in facts && facts.targetDefinitionId !== undefined ? [facts.targetDefinitionId] : [])];
  return ids.every(id => isCardDefinitionId(id) && !!publicCardTitle(id, cards, language));
}
function renderableSearchInstallPart(event: PublicGameEvent, cards?: PublicCardPresentationsById, language?: CardLanguage) {
  const local = revealedSearchInstallPart(event);
  return revealedSearchInstallRenderable(local, cards, language) ? local : undefined;
}
function ownsSearchSourceTrash(event: PublicGameEvent, facts: NonNullable<ReturnType<typeof readRevealedSearchInstallReceipt>>) {
  return facts.phase === "opened" && !facts.played &&
    facts.sourceTrashed === true &&
    (event.publicPayload.resolvedEffects === undefined || Array.isArray(event.publicPayload.resolvedEffects)) &&
    !event.publicPayload.resolvedEffects?.some(effect => !effect || typeof effect !== "object" ||
      effect.visibility === "public" && effect.sourceDefinitionId === facts.sourceDefinitionId &&
      (effect.kind === "trash_source" || effect.kind === "trash_source_when_empty"));
}

/** Remove an explained flat value and only its equal display copies. */
function removeExplainedValue(payload: PublicGameEvent["publicPayload"], key: keyof PublicGameEvent["publicPayload"]) {
  const value = payload[key];
  if (value === undefined) return;
  if (payload.targets?.[key] === value) { payload.targets = { ...payload.targets }; delete payload.targets[key]; }
  if (payload.amounts?.[key] === value) { payload.amounts = { ...payload.amounts }; delete payload.amounts[key]; }
  delete payload[key];
}
/** Remove only the migrated primary facts; independent effects/choices remain. */
export function withoutRevealedSearchInstallPrimary(event: ChoiceEvent): ChoiceEvent {
  return stripSearchInstallPrimary(event, revealedSearchInstallPart(event));
}
function stripSearchInstallPrimary(event: ChoiceEvent, local: ReturnType<typeof revealedSearchInstallPart>): ChoiceEvent {
  const p = { ...event.publicPayload };
  // The canonical public ability envelope mirrors flat facts in targets/amounts.
  // Consume the same verified fact through both representations, not an
  // unrelated nested result or a separate set of presentation rules.
  const claim = (key: keyof PublicGameEvent["publicPayload"]) => {
    if (local && typeof key === "string" && p[key] !== undefined) removeExplainedValue(p, key);
    else delete p[key];
  };
  const heap = p.hiddenZoneAction === "p3_37_search_trash_to_grip";
  if (p.hiddenZoneAction === "p3_37_search_stack_to_grip" || heap) {
    claim("hiddenZoneAction");
    claim("publicRevealKind");
    claim("publicRevealDefinitionId");
    claim("publicRevealDefinitionIds");
    claim("revealedCount");
    claim("selectedCount");
    claim("movedCardCount");
    claim("shufflePerformed");
    claim("searchedZone");
    claim("searchDestination");
  }
  if (local?.sourceTrashed) {
    claim("sourceTrashed");
    if (p.trashedCardDefinitionId === local?.facts.sourceDefinitionId) claim("trashedCardDefinitionId");
  }
  if (local && "gripTrashedCount" in local.facts && local.facts.gripTrashedCount !== undefined) {
    for (const key of ["runnerEventAbility", "trashedCount", "searchedCount", "movedToGripCount", "stackShuffled"] as const) claim(key);
  }
  if (local && (local.part.step === 1 || local.part.step === 0 && local.facts.phase === "searched") &&
      (p.shuffled === true || heap && p.shuffled === false)) claim("shuffled");
  if (p.drawInstallFromSearch === true && local?.facts.phase !== "installed") {
    delete p.drawInstallFromSearch;
    delete p.drawInstallSourceDefinitionId;
    delete p.drawInstallStatus;
    delete p.drawInstallDrawnCount;
    delete p.drawInstallTargetDefinitionId;
    delete p.drawInstallCredits;
  }
  return { ...event, publicPayload:p, revealedSearchPrimaryHandled:true };
}
function searchResultText(
  facts: NonNullable<ReturnType<typeof readRevealedSearchInstallReceipt>>,
  cards: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
) {
  const ids = facts.foundDefinitionIds.filter(isCardDefinitionId);
  const heap = "searchSourceZone" in facts && facts.searchSourceZone === "heap";
  return [
    ids.length ? t(heap ? "details.heapReturned" : "details.searchRevealed", { target: ids.map(id => cardName(id, cards, t)).join(", ") })
      : t("details.searchPrivate", { count: "foundCount" in facts ? facts.foundCount : 0 }),
    ...(!heap ? [t("details.searchShuffled")] : []),
  ].join(" · ");
}

/** Ordered consequences of an already accepted search beginning. The caller
 * owns the source heading, event keys and the lifetime of the open row. */
function searchBeginningRows(facts: NonNullable<ReturnType<typeof readRevealedSearchInstallReceipt>>, source: string, sourceTrashed: boolean, t: ChronicleTranslate) {
  const rows: { key: string; text: string }[] = [];
  const heap = "searchSourceZone" in facts && facts.searchSourceZone === "heap";
  if ("paidCredits" in facts && typeof facts.paidCredits === "number" && (facts.paidCredits > 0 || heap))
    rows.push({key:"search-cost",text:t("resultList.paid",{amount:facts.paidCredits})});
  if (sourceTrashed) rows.push({key:"search-source-trash",text:t("details.sourceTrashed",{source})});
  if ("gripTrashedCount" in facts && typeof facts.gripTrashedCount === "number")
    rows.push({key:"search-grip-trash",text:t("resultList.gripTrashed",{count:facts.gripTrashedCount})});
  if (facts.phase === "opened") rows.push({key:"search:progress",text:t(heap ? "resultList.heapSearchOpen" : "resultList.searchOpen")});
  return rows;
}

export function revealedSearchInstallStandaloneTitle(event: PublicGameEvent, cards: PublicCardPresentationsById | undefined, t: ChronicleTranslate): string | undefined {
  return searchInstallTitle(revealedSearchInstallPart(event), cards, t);
}
function searchInstallTitle(local: ReturnType<typeof revealedSearchInstallPart>, cards: PublicCardPresentationsById | undefined, t: ChronicleTranslate): string | undefined {
  if (!local || !revealedSearchInstallRenderable(local, cards)) return;
  const {part, facts} = local;
  const source = cardName(facts.sourceDefinitionId,cards,t);
  if (facts.phase === "opened") return [t(!facts.played ? "resultList.activated" : "resultList.played",{source}),
    ...searchBeginningRows(facts, source, local.sourceTrashed, t).map(row => row.text)].join(" ");
  const parts: string[] = [];
  if (part.step <= 1) {
    parts.push(searchResultText(facts, cards, t));
  }
  if (part.step === 0 && "paidCredits" in facts) {
    parts.unshift(t("resultList.paid", {amount:facts.paidCredits!}),
      ...("gripTrashedCount" in facts ? [t("resultList.gripTrashed", {count:facts.gripTrashedCount!})] : []));
  }
  if (facts.phase === "searched") parts.unshift(t(part.step === 0 ? "resultList.played" : "resultList.source",{source}));
  else if (facts.phase !== "empty") {
    if (facts.phase === "installed" && "targetDefinitionId" in facts && isCardDefinitionId(facts.targetDefinitionId) && "installCredits" in facts && typeof facts.installCredits === "number")
      parts.push(t("details.searchInstall_installed",{source,target:cardName(facts.targetDefinitionId,cards,t),credits:facts.installCredits}));
    else parts.push(t(`details.searchInstall_${facts.phase === "found" ? "drawing" : facts.phase}`,{source}));
  } else parts.unshift(t("resultList.source",{source}));
  return parts.join(" · ");
}
/** A standalone render reads the current public receipt once. The group path
 * still independently validates its actual Shared step and projected payload. */
export function revealedSearchInstallPresentation(event: ChoiceEvent, cards: PublicCardPresentationsById | undefined, t: ChronicleTranslate) {
  const local = revealedSearchInstallPart(event);
  const title = event.revealedSearchPrimaryHandled ? undefined : searchInstallTitle(local, cards, t);
  const installCredits = local?.facts.phase === "installed" && "installCredits" in local.facts ? local.facts.installCredits : undefined;
  return { title, installCredits, event: title || event.revealedSearchPrimaryHandled ? stripSearchInstallPrimary(event, local) : event };
}
/** Existing primary presentation must actually describe the claimed facts.
 * Automatic effects without that primary stay ordinary, independently visible effects. */
function inspectionPrimaryMatches(event: PublicGameEvent, part: PublicChroniclePart, facts: ReturnType<typeof readStackInspectionReceipt>) {
  const p = event.publicPayload;
  if (!facts || p.actor !== part.owner || p.sourceDefinitionId !== part.sourceDefinitionId ||
      p.revealedSearchInstall === true || p.drawInstallFromSearch === true) return false;
  if (facts.phase === "ordered")
    return p.hiddenZoneAction === "stack_inspection_remainder" &&
      p.stackRemainderCount === facts.remainderCount && p.stackRemainderPending === false &&
      p.shufflePerformed === false;
  if (p.hiddenZoneAction !== "p3_37_look_top_stack_take_matching" ||
      p.privateLookCount !== facts.lookedCount) return false;
  if (facts.phase === "opened") return p.takenCardCount === undefined;
  if (facts.phase === "empty") return p.takenCardCount === 0;
  const ids = facts.foundDefinitionIds;
  return p.takenCardCount === ids.length && p.paidCredits === facts.paidCredits &&
    (ids.length ? p.publicRevealKind === "reveal" && p.publicRevealDefinitionIds === ids.join(",")
      : p.publicRevealDefinitionIds === undefined && p.publicRevealKind === undefined) &&
    p.shufflePerformed === (facts.remainder === "shuffled") &&
    (facts.remainder === "shuffled"
      ? p.stackRemainderCount === undefined && p.stackRemainderPending === undefined
      : p.stackRemainderCount === facts.remainderCount && p.stackRemainderPending === (facts.remainder === "ordering"));
}

function stackInspectionRenderable(part: PublicChroniclePart, facts: ReturnType<typeof readStackInspectionReceipt>, cards?: PublicCardPresentationsById, language?: CardLanguage) {
  return !!facts && (!cards || [part.sourceDefinitionId,
    ...(facts.phase === "selected" ? facts.foundDefinitionIds : [])].every(id => isCardDefinitionId(id) && !!publicCardTitle(id,cards,language)));
}
/** Diagnose only the raw parts of this event, independently of its accepted steps. */
export function stackInspectionDiagnosticValid(event: PublicGameEvent, cards?: PublicCardPresentationsById, language?: CardLanguage) {
  const valid = (Array.isArray(event.publicPayload.chronicleParts) ? event.publicPayload.chronicleParts : [])
    .map(readPublicChroniclePart).flatMap(part => {
      const facts = part?.receipt.kind === "stackInspection" && readStackInspectionReceipt(event,part);
      return part && facts ? [{part,facts}] : [];
    });
  return valid.length > 0 && valid.every(({part,facts}) => stackInspectionRenderable(part,facts,cards,language)) &&
    (!hasStackInspectionPrimary(event) || valid.filter(({part,facts}) => inspectionPrimaryMatches(event,part,facts)).length === 1);
}
function revealedStackInstallRenderable(event: PublicGameEvent, facts: ReturnType<typeof readRevealedStackInstallReceipt>, cards?: PublicCardPresentationsById, language?: CardLanguage) {
  return !!facts && (event.publicPayload.actionType===undefined || event.publicPayload.actionType===event.type) && (!cards || [facts.sourceDefinitionId,
    ...("shownDefinitionIds" in facts ? facts.shownDefinitionIds : []),
    ...("selectedDefinitionId" in facts ? [facts.selectedDefinitionId] : []),
    ...("prevention" in facts && facts.prevention ? [facts.prevention.sourceDefinitionId] : []),
    ...("backupDefinitionId" in facts && facts.backupDefinitionId !== undefined ? [facts.backupDefinitionId] : []),
  ].every(id => isCardDefinitionId(id) && !!publicCardTitle(id, cards, language)));
}
function scopeExposurePhase(phase: unknown) {
  return phase === "scopeSelection" || phase === "scopePrevention" || phase === "scopeReview" ||
    phase === "scopeResolved" || phase === "scopeClosed";
}
export function hasScopedExposureClaim(event: PublicGameEvent) {
  const p = event.publicPayload;
  return (p.exposureChronicleSourceDefinitionId!==undefined &&
      (p.hiddenZoneAction==="scoped_exposure_choose_fort" || p.hiddenZoneAction==="scoped_exposure_choose_distinct_forts" ||
       p.hiddenZoneAction==="scoped_fort_exposure")) || p.exposureScopeProfile !== undefined || p.exposureScopeReaction !== undefined ||
    scopeExposurePhase(p.exposureChroniclePhase) ||
    (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part => part?.receipt?.kind === "exposure" &&
      ("scope" in part.receipt || scopeExposurePhase(part.receipt.phase))));
}
function chosenExposurePhase(phase: unknown) {
  return scopeExposurePhase(phase) || phase === "selection" || phase === "selected" || phase === "fortSelection" ||
    phase === "fortSelected" || phase === "fortDeclined" || phase === "fortTargetsSelected" || phase === "breachReview" || phase === "breachObserved" || phase === "breachClosed";
}
function chosenExposureNativeMarker(action: unknown) {
  return action === "multi_expose_installed_corp_cards_choice" || action === "multi_expose_installed_corp_cards" ||
    action === "expose_installed_cards_fort_select" || action === "expose_installed_cards_single_fort_choice" ||
    action === "expose_installed_cards_single_fort" || action === "schematics_search_engine_expose_installed_cards_review" ||
    action === "schematics_search_engine_expose_installed_cards" || action === "schematics_search_engine_expose_installed_cards_finish";
}
/** Current HQ breach claims fail closed; an older no-breach direct
 * access marker remains on its original path. */
export function hasHqBreachExposureClaim(event: PublicGameEvent) {
  const p=event.publicPayload;
  return !hasScopedExposureClaim(event) && (p.exposureBreachRunId!==undefined || p.exposureBreachTargetPositions!==undefined ||
    (typeof p.exposureChroniclePhase==="string" && p.exposureChroniclePhase.startsWith("breach")) ||
    ((typeof p.breachId==="string" || p.exposureChronicleSourceDefinitionId!==undefined) && (p.hiddenZoneAction==="schematics_search_engine_expose_installed_cards_review" ||
      p.hiddenZoneAction==="schematics_search_engine_expose_installed_cards" || p.hiddenZoneAction==="schematics_search_engine_expose_installed_cards_finish")) ||
    (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part=>part?.receipt?.kind==="exposure" && typeof part.receipt.phase==="string" && part.receipt.phase.startsWith("breach"))));
}
/** Recognise the native chosen profiles, including damaged current claims,
 * without capturing unbound old multi-exposure events or scalar exposure. */
export function hasChosenExposureClaim(event: PublicGameEvent) {
  const p = event.publicPayload;
  return hasScopedExposureClaim(event) || hasHqBreachExposureClaim(event) || chosenExposurePhase(p.exposureChroniclePhase) || p.exposurePlayPaidCredits !== undefined || p.exposureBreachRunId !== undefined ||
    (p.exposureChronicleSourceDefinitionId !== undefined && chosenExposureNativeMarker(p.hiddenZoneAction)) ||
    (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part => part?.receipt?.kind === "exposure" && chosenExposurePhase(part.receipt.phase)));
}
function chosenExposureReceipt(part: PublicChroniclePart) {
  return part.receipt.kind === "exposure" && chosenExposurePhase(part.receipt.phase);
}
export function chosenExposurePart(event: PublicGameEvent, cards?: PublicCardPresentationsById, language?: CardLanguage) {
  const raw = (Array.isArray(event.publicPayload.chronicleParts) ? event.publicPayload.chronicleParts : [])
    .filter(part => part?.receipt?.kind === "exposure");
  const part = raw.length === 1 ? readPublicChroniclePart(raw[0]) : undefined;
  const facts = part && readChosenExposureReceipt(event, part);
  return part && facts && hasScopedExposureClaim(event) === ("scope" in facts) && (!cards ||
    [part.sourceDefinitionId, ...("scope" in facts && facts.reaction && facts.reaction.decision!=="pass" ? [facts.reaction.sourceDefinitionId] : []), ...("observations" in facts ? facts.observations.map(target=>target.definitionId) : "targets" in facts && facts.targets ? facts.targets.map(target => target.definitionId) : [])]
      .every(id => isCardDefinitionId(id) && !!publicCardTitle(id, cards, language))) ? {part,facts} : undefined;
}
export function chosenExposureLocalActionUse(event: ChoiceEvent, t?: ChronicleTranslate) {
  const p = event.publicPayload;
  if (!(event.chosenExposurePrimaryHandled || hasChosenExposureClaim(event)) || (p.actor !== "runner" && p.actor !== "corp") ||
      (p.actionType !== undefined && p.actionType !== event.type)) return;
  return actionUseFromPayload(p,t);
}
/** Recognise the actual current owner, including a missing/corrupt part;
 * unbound old presentation examples retain their original legacy path. */
export function hasAgendaPurgeClaim(event: PublicGameEvent) {
  const p=event.publicPayload;
  return p.agendaPurgeChroniclePhase!==undefined || p.agendaPurgeChronicleSourceDefinitionId!==undefined || p.agendaPurgePayment!==undefined ||
    (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part=>part?.receipt?.kind==="agendaPurge"));
}
export function agendaPurgePart(event: PublicGameEvent,cards?:PublicCardPresentationsById,language?:CardLanguage) {
  const parts=(Array.isArray(event.publicPayload.chronicleParts)?event.publicPayload.chronicleParts:[])
    .filter(part=>part?.receipt?.kind==="agendaPurge");
  const part=parts.length===1?readPublicChroniclePart(parts[0]):undefined;
  const facts=part&&readAgendaPurgeReceipt(event,part);
  return part&&facts&&(!cards||[part.sourceDefinitionId,...facts.revealedDefinitionIds].every(id=>!!publicCardTitle(id,cards,language)))?{part,facts}:undefined;
}
export function agendaPurgeLocalActionUse(event: ChoiceEvent,t?:ChronicleTranslate) {
  const p=event.publicPayload;
  if (!(event.agendaPurgePrimaryHandled || hasAgendaPurgeClaim(event)) ||
      (p.actor!=="runner" && p.actor!=="corp") ||
      (p.actionType!==undefined && p.actionType!==event.type)) return;
  return actionUseFromPayload(p,t);
}
/** The final action's independently emitted payment totals remain actual
 * local facts even when the primary result claim is damaged. No balance or
 * card/target inference; mismatching envelope mirrors cannot prove a fee. */
export function agendaPurgePaymentRows(event: PublicGameEvent,t:ChronicleTranslate):ChronicleResultLine[] {
  const p=event.publicPayload;
  if (!hasAgendaPurgeClaim(event) || p.actor!=="corp" || event.type!=="resolve_choice" ||
      (p.actionType!==undefined && p.actionType!==event.type)) return [];
  const payment=readAgendaPurgePayment(p.agendaPurgePayment);
  if (!payment) return [];
  const {installCreditsPaid:install,rezAdditionalCreditsPaid:rez,rezAgendaPointsPaid:points}=payment;
  for(const [key,amount] of [["effectDrivenAdditionalInstallCreditsPaid",install],["effectDrivenAdditionalRezCreditsPaid",rez],["effectDrivenRezAgendaPointsPaid",points]] as const) {
    if (p[key]!==amount || (p.amounts?.[key]!==undefined && p.amounts?.[key]!==amount)) return [];
  }
  if (!install && !rez && !points) return [];
  return [{key:"agendaPurge:payment",text:t("resultList.agendaPurgeAdditionalCosts",{install,rez,points}),cardDefinitionIds:[]}];
}
export { hasDirectHeapInstallClaim };
export function hasDirectStackInstallClaim(event:ChoiceEvent) {
  const p=event.ownPayload??event.publicPayload;
  if(hasDirectHeapInstallPrimary(p))return hasDirectHeapInstallClaim(event)||hasDirectStackInstallStackMarker(p);
  return p.directStackInstallPhase!==undefined || p.directStackInstallLocal!==undefined || p.hiddenZoneAction==="p3_38_search_stack_install" || (Array.isArray(p.chronicleParts)&&p.chronicleParts.some(part=>part?.receipt?.kind==="directStackInstall"));
}
function readUniqueLocalPart<T>(event:PublicGameEvent, kind:PublicChroniclePart["receipt"]["kind"], read:(event:PublicGameEvent,part:PublicChroniclePart)=>T|undefined) {
  const raw=(Array.isArray(event.publicPayload.chronicleParts)?event.publicPayload.chronicleParts:[]).filter(part=>part?.receipt?.kind===kind);
  const part=raw.length===1?readPublicChroniclePart(raw[0]):undefined;
  const facts=part&&read(event,part);
  return part&&facts?{part,facts}:undefined;
}
export function directStackInstallPart(event:PublicGameEvent) {
  return readUniqueLocalPart(event,"directStackInstall",readDirectStackInstallReceipt);
}
function directHeapFacts(event:ChoiceEvent) {
  return readDirectStackInstallIndependentFacts({...event,publicPayload:event.ownPayload??event.publicPayload});
}
function factActionUse(use:Pick<ChronicleActionUse,"clicks"|"start"|"end">|undefined,t?:ChronicleTranslate) {
  return use?formatActionUse(use.clicks,use.start,use.end,t):undefined;
}
function directLocalFacts(event:ChoiceEvent){
  return hasDirectHeapInstallClaim(event)?directHeapFacts(event):undefined;
}
export function directStackInstallLocalSource(event:ChoiceEvent) {
  return directLocalFacts(event)?.sourceDefinitionId;
}
function directLocalAction(event:ChoiceEvent,t:ChronicleTranslate|undefined,facts:ReturnType<typeof directLocalFacts>) {
  if(facts)return factActionUse(facts.actionUse,t);
  const p=event.publicPayload;
  if(!hasDirectStackInstallClaim(event)||p.actor!=="runner"||(p.actionType!==undefined&&p.actionType!==event.type))return;
  return actionUseFromPayload(p,t);
}
export function directStackInstallLocalActionUse(event:ChoiceEvent,t?:ChronicleTranslate) {
  return directLocalAction(event,t,directLocalFacts(event));
}
function addDirectInstallTarget(add:(key:string,text:string,ids?:CardDefinitionId[])=>void,target:DirectStackInstallTarget|null|undefined,t:ChronicleTranslate,cards?:PublicCardPresentationsById) {
  if(target?.kind==="ice")add("direct:target",t("resultList.directTargetAt",{target:exposedInstalledPosition(target.serverId,"ice",target.position-1,t)+(target.definitionId===undefined?"":` (${cardName(target.definitionId,cards,t)})`)}),target.definitionId===undefined?[]:[target.definitionId]);
  else if(target?.kind==="subtype")add("direct:target",t("details.installedProgramSubtype",{subtype:t(`details.subtype_${target.subtype}`)}));
}
function directHeapRows(event:ChoiceEvent,t:ChronicleTranslate,cards?:PublicCardPresentationsById,facts=directHeapFacts(event)):ChronicleResultLine[]{
  const rows:ChronicleResultLine[]=[];
  const add=(key:string,text:string,cardDefinitionIds:CardDefinitionId[]=[])=>rows.push({key,text,cardDefinitionIds});
  if(facts.sourceRemoved)add("direct:sourceRemoved",t("resultList.directSourceRemoved"));
  if(facts.paidCredits!==undefined&&facts.paidCredits>0)add("direct:paid",t("resultList.paid",{amount:facts.paidCredits}));
  if(facts.installCredits!==undefined){
    const total=facts.installCredits;
    add("direct:installPayment",t("details.installCost",{total}));
    const paid=facts.installationPayment;
    if(paid){
      const breakdown=installPaymentText({kind:"runnerInstall",origin:publicEventIdentity(event),payer:"runner",total,
        poolCredits:paid.normal,hostedCredits:paid.hosted,recurringWithinHosted:paid.recurring,
        temporaryCredits:paid.temporary,sourceDefinitionIds:paid.sourceDefinitionIds},total,id=>cardName(id,cards,t),t);
      if(breakdown.length)add("direct:installPaymentBreakdown",breakdown.join(" "),[...paid.sourceDefinitionIds]);
    }
  }
  if(facts.movement){
    const {definitionId,host,target}=facts.movement;
    add("direct:installed",t("resultList.directHeapInstalled",{program:cardName(definitionId,cards,t)}),[definitionId]);
    if(host)add("direct:host",t("resultList.directHostedAt",{host:cardName(host.definitionId,cards,t),zone:host.zone,position:host.position}),[host.definitionId]);
    addDirectInstallTarget(add,target,t,cards);
  }
  return rows;
}
/** Both callers prove the return and pre-search shuffle before formatting. */
function directStackReturnRows(ids: readonly CardDefinitionId[], t: ChronicleTranslate, cards?: PublicCardPresentationsById): ChronicleResultLine[] {
  return [
    {key:"direct:uninstalled",text:t("resultList.directReturned",{cards:ids.map(id=>cardName(id,cards,t)).join(", ")}),cardDefinitionIds:[...ids]},
    {key:"direct:preShuffle",text:t("details.searchShuffled"),cardDefinitionIds:[]},
  ];
}
/** Local actual payment facts remain independent of accepting a broken primary claim. */
function directStackInstallLocalRows(facts:ReturnType<typeof directLocalFacts>,t:ChronicleTranslate,cards:PublicCardPresentationsById|undefined,event:ChoiceEvent):ChronicleResultLine[]{
  if(facts)return directHeapRows(event,t,cards,facts);
  if(!hasDirectStackInstallClaim(event)||event.publicPayload.actor!=="runner")return [];
  const rows:ChronicleResultLine[]=[];
  const local={...event,publicPayload:event.ownPayload??event.publicPayload};
  const payment=readDirectStackInstallPayment(local);
  const returned=readDirectStackInstallReturns(local);
  if(returned)rows.push(...directStackReturnRows(returned.definitionIds,t,cards));
  if(payment?.amount!==undefined&&payment.amount>0)rows.push({key:"direct:localPayment",text:t("resultList.paid",{amount:payment.amount}),cardDefinitionIds:[]});
  if(payment?.reserve)rows.push({key:"direct:localReserve",text:t("resultList.directReserve",payment.reserve),cardDefinitionIds:[]});
  return rows;
}
export function hasTemporaryProgramInstallClaim(event: ChoiceEvent) {
  const p=event.ownPayload??event.publicPayload;
  if(p.temporaryProgramInstallPhase!==undefined || p.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_choice" || p.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_selected" || p.hiddenZoneAction==="p3_38_stack_or_trash_program_install" || (Array.isArray(p.chronicleParts)&&p.chronicleParts.some(part=>part?.receipt?.kind==="temporaryProgramInstall")))return true;
  return p.temporaryProgramInstallLocal!==undefined&&!hasDirectHeapInstallOwner(event);
}
export function temporaryProgramInstallPart(event:PublicGameEvent) {
  return readUniqueLocalPart(event,"temporaryProgramInstall",readTemporaryProgramInstallReceipt);
}
export function temporaryProgramInstallLocalActionUse(event:ChoiceEvent,t?:ChronicleTranslate) {
  const local={...event,publicPayload:event.ownPayload??event.publicPayload};const p=local.publicPayload;
  if(!hasTemporaryProgramInstallClaim(local)||p.actor!=="runner"||event.type!=="play_event"||(p.actionType!==undefined&&p.actionType!==event.type))return;
  return actionUseFromPayload(p,t);
}
type TemporaryIndependent=NonNullable<ReturnType<typeof readTemporaryProgramInstallIndependentFacts>> & {returns?:TemporaryProgramReturnResult[]};
function temporaryProgramRows(facts:TemporaryIndependent|undefined,t:ChronicleTranslate,cards?:PublicCardPresentationsById):ChronicleResultLine[]{
  const rows:ChronicleResultLine[]=[];
  const add=(key:string,text:string,ids:CardDefinitionId[]=[])=>rows.push({key,text,cardDefinitionIds:ids});
  if(!facts)return rows;
  if(facts.payment)add("temporary:paid",t("resultList.paid",{amount:facts.payment.credits}));
  const mu=facts.muTrashedDefinitionIds??[];
  if(mu.length)add("temporary:muTrash",t("details.muTrashed",{count:mu.length,cards:mu.map(id=>cardName(id,cards,t)).join(", ")}),[...mu]);
  if(facts.installed){const {zone,definitionId:id}=facts.installed;
    if(zone==="stack")add("temporary:revealed",t("details.programStackReveal",{program:cardName(id,cards,t)}),[id]);
    add("temporary:installed",t("resultList.temporaryInstalled",{program:cardName(id,cards,t),origin:t(zone==="stack"?"details.temporaryInstallFromStack":"details.temporaryInstallFromHeap")}),[id]);
    add("temporary:shuffle",t("details.searchShuffled"));
    add("temporary:laterReturn",t("details.returnsAtTurnEnd"));
  }
  for(const [index,result] of (facts.returns??[]).entries()){
    const ids=result.trashedDefinitionIds;
    add(`temporary:return:${index}`,t("resultList.temporaryReturned",{source:cardName(result.sourceDefinitionId,cards,t),program:cardName(result.definitionId,cards,t)}),[result.sourceDefinitionId,result.definitionId]);
    if(ids.length)add(`temporary:hostTrash:${index}`,t("details.hostedProgramsTrashed",{count:ids.length,cards:ids.map(id=>cardName(id,cards,t)).join(", ")}),[...ids]);
  }
  for(const [index,id] of (facts.returnedDefinitionIds??[]).entries())add(`temporary:return:local:${index}`,t("resultList.temporaryReturnedLocal",{program:cardName(id,cards,t)}),[id]);
  if(facts.hostTrashedDefinitionIds?.length && !(facts.returns??[]).some(result=>result.trashedDefinitionIds.length)){const ids=facts.hostTrashedDefinitionIds;add("temporary:hostTrash:local",t("details.hostedProgramsTrashed",{count:ids.length,cards:ids.map(id=>cardName(id,cards,t)).join(", ")}),[...ids]);}
  return rows;
}
export function temporaryProgramInstallLocalRows(event:ChoiceEvent,t:ChronicleTranslate,cards?:PublicCardPresentationsById):ChronicleResultLine[]{
  const local={...event,publicPayload:event.ownPayload??event.publicPayload};
  return hasTemporaryProgramInstallClaim(local)?temporaryProgramRows(readTemporaryProgramInstallIndependentFacts(local),t,cards):[];
}
function temporaryPrimaryRows(facts:TemporaryProgramInstallReceipt,t:ChronicleTranslate,cards?:PublicCardPresentationsById){
  return temporaryProgramRows(facts.phase==="source"?{payment:{credits:facts.paidCredits,clicks:facts.paidClicks}}:facts.phase==="installed"?{installed:{zone:facts.zone,definitionId:facts.definitionId,creditsPaid:facts.creditsPaid,shuffled:facts.shuffled},muTrashedDefinitionIds:facts.muTrashedDefinitionIds}:facts.phase==="returned"?{returns:facts.results}:undefined,t,cards);
}
export { hasCorpArchivesRecoveryClaim, hasCorpArchivesRecoveryEventClaim };
export function corpArchivesRecoveryPart(event:PublicGameEvent) {
  return readUniqueLocalPart(event,"corpArchivesRecovery",readCorpArchivesRecoveryReceipt);
}
function archivesLocalFacts(event:ChoiceEvent) {
  const local={...event,publicPayload:event.ownPayload??event.publicPayload};
  return hasCorpArchivesRecoveryClaim(local.publicPayload)?readCorpArchivesRecoveryIndependentFacts(local):{};
}
function archivesSource(event:ChoiceEvent,facts:ArchivesIndependent){
  return event.type==="play_operation"||event.type==="trigger_ability"?facts.sourceDefinitionId:undefined;
}
export function corpArchivesRecoveryLocalSource(event:ChoiceEvent){
  return archivesSource(event,archivesLocalFacts(event));
}
function archivesAction(event:ChoiceEvent,t:ChronicleTranslate|undefined,facts:ArchivesIndependent) {
  const p=event.ownPayload??event.publicPayload;
  if(p.actor!=="corp"||(event.type!=="play_operation"&&event.type!=="trigger_ability")||
    (p.actionType!==undefined&&p.actionType!==event.type))return;
  return factActionUse(facts.actionUse,t);
}
export function corpArchivesRecoveryLocalActionUse(event:ChoiceEvent,t?:ChronicleTranslate) {
  return archivesAction(event,t,archivesLocalFacts(event));
}
type ArchivesIndependent=ReturnType<typeof readCorpArchivesRecoveryIndependentFacts>;
function corpArchivesRecoveryRows(facts:ArchivesIndependent,t:ChronicleTranslate,cards?:PublicCardPresentationsById):ChronicleResultLine[]{
  const rows:ChronicleResultLine[]=[];
  if(facts.paidCredits!==undefined&&facts.paidCredits>0)rows.push({key:"archivesRecovery:paid",text:t("resultList.paid",{amount:facts.paidCredits}),cardDefinitionIds:[]});
  if(facts.movement){
    const {movedCount,revealedDefinitionIds,revealedTitles}=facts.movement;
    const ids=revealedDefinitionIds??[];
    const text=movedCount===0?t("resultList.archivesRecoveryNone"):revealedDefinitionIds
      ? t("resultList.archivesRecoveryRevealed",{count:movedCount,cards:revealedCardTitles(ids,revealedTitles,id=>publicCardTitle(id,cards)).join(", ")})
      : t("resultList.archivesRecoveryMoved",{count:movedCount});
    rows.push({key:"archivesRecovery:moved",text,cardDefinitionIds:[...ids]});
  }
  return rows;
}
function corpArchivesRecoveryLocalRows(facts:ArchivesIndependent,t:ChronicleTranslate,cards?:PublicCardPresentationsById):ChronicleResultLine[]{
  return corpArchivesRecoveryRows(facts,t,cards);
}
function corpArchivesRecoveryPrimaryRows(facts:CorpArchivesRecoveryReceipt,t:ChronicleTranslate,cards?:PublicCardPresentationsById):ChronicleResultLine[]{
  return corpArchivesRecoveryRows(facts.phase==="opened"?{paidCredits:facts.paidCredits}:{movement:{movedCount:facts.movedCount,...("revealedDefinitionIds" in facts?{revealedDefinitionIds:facts.revealedDefinitionIds,revealedTitles:facts.revealedTitles}:{})}},t,cards);
}
export { hasRunnerGripReturnClaim };
export function runnerGripReturnPart(event:PublicGameEvent) {
  return readUniqueLocalPart(event,"runnerGripReturn",readRunnerGripReturnReceipt);
}

function gripReturnLocalFacts(event: ChoiceEvent) {
  return readRunnerGripReturnIndependentFacts({ ...event, publicPayload: event.ownPayload ?? event.publicPayload });
}
export function runnerGripReturnLocalSource(event: ChoiceEvent) {
  return gripReturnLocalFacts(event).sourceDefinitionId;
}
export function runnerGripReturnLocalActionUse(event: ChoiceEvent, t?: ChronicleTranslate) {
  return factActionUse(gripReturnLocalFacts(event).actionUse,t);
}
function runnerGripReturnRows(facts: ReturnType<typeof readRunnerGripReturnIndependentFacts>, t: ChronicleTranslate, cards?: PublicCardPresentationsById): ChronicleResultLine[] {
  const rows: ChronicleResultLine[] = [];
  if (facts.paidCredits !== undefined)
    rows.push({ key: "gripReturn:paid", text: t("resultList.paid", { amount: facts.paidCredits }), cardDefinitionIds: [] });
  if (facts.movement) {
    const { sourceZone, returnedDefinitionId } = facts.movement;
    rows.push({
      key: "gripReturn:moved",
      text: t("resultList.runnerGripReturned", { card: cardName(returnedDefinitionId, cards, t), zone: sourceZone }),
      cardDefinitionIds: [returnedDefinitionId],
    });
  }
  return rows;
}
function runnerGripReturnLocalRows(facts:ReturnType<typeof gripReturnLocalFacts>,t:ChronicleTranslate,cards?:PublicCardPresentationsById) {
  return runnerGripReturnRows(facts,t,cards);
}

/** Bind the existing independent reader to this output only, not a second grouping pass. */
function bindLocalEvidence<T>(read:(event:ChoiceEvent)=>T,
  action:(event:ChoiceEvent,t:ChronicleTranslate,facts:T)=>ReturnType<typeof directStackInstallLocalActionUse>,
  rows:(facts:T,t:ChronicleTranslate,cards:PublicCardPresentationsById|undefined,event:ChoiceEvent)=>ChronicleResultLine[],
  source:(event:ChoiceEvent,facts:T)=>CardDefinitionId|undefined, describesAction:(facts:T)=>boolean) {
  return (event:ChoiceEvent,t:ChronicleTranslate,cards?:PublicCardPresentationsById)=>{
    const facts=read(event);
    return {action:()=>action(event,t,facts),rows:()=>rows(facts,t,cards,event),source:()=>source(event,facts),describesAction:describesAction(facts)};
  };
}
const localOwners = [
  {kind:"directStackInstall", claims:hasDirectStackInstallClaim, read:directStackInstallPart, diagnostic:"direct-stack-install-invalid",
    evidence:bindLocalEvidence(directLocalFacts,directLocalAction,directStackInstallLocalRows,(_event,facts)=>facts?.sourceDefinitionId,facts=>facts!==undefined)},
  {kind:"runnerGripReturn", claims:hasRunnerGripReturnClaim, read:runnerGripReturnPart, diagnostic:"runner-grip-return-invalid",
    evidence:bindLocalEvidence(gripReturnLocalFacts,(_event,t,facts)=>factActionUse(facts.actionUse,t),runnerGripReturnLocalRows,(_event,facts)=>facts.sourceDefinitionId,()=>true)},
  {kind:"corpArchivesRecovery", claims:hasCorpArchivesRecoveryEventClaim, read:corpArchivesRecoveryPart, diagnostic:"corp-archives-recovery-invalid",
    evidence:bindLocalEvidence(archivesLocalFacts,archivesAction,corpArchivesRecoveryLocalRows,archivesSource,()=>true)},
  {kind:"temporaryProgramInstall", claims:hasTemporaryProgramInstallClaim, read:temporaryProgramInstallPart, diagnostic:"temporary-program-install-invalid",
    evidence:bindLocalEvidence(()=>undefined,temporaryProgramInstallLocalActionUse,(_facts,t,cards,event)=>temporaryProgramInstallLocalRows(event,t,cards),()=>undefined,()=>false)},
] as const;
type LocalOwner=typeof localOwners[number];
type LocalKind=LocalOwner["kind"];
const primaryKey=(kind:LocalKind)=>`${kind}Primary` as const;
const handledKey=(kind:LocalKind)=>`${kind}PrimaryHandled` as const;
export function localResultOwners(event:ChoiceEvent, handled:boolean) {
  return localOwners.filter(owner=>handled?event[handledKey(owner.kind)]:!event[handledKey(owner.kind)]&&owner.claims(event));
}
// Preserve the existing view precedence without dropping other independently
// claimed owners in the panel. Registration order is a separate concern.
export function localResultPresentation(event:ChoiceEvent, claims:Claims|undefined, owners:readonly LocalOwner[], t:ChronicleTranslate, cards?:PublicCardPresentationsById, suppressAction=false) {
  const owner=owners.find(candidate=>candidate.kind!=="directStackInstall")??owners[0];
  if(!owner)return;
  const evidence=new Map<LocalOwner,ReturnType<LocalOwner["evidence"]>>();
  const read=(candidate:LocalOwner)=>{
    const result=evidence.get(candidate)??candidate.evidence(event,t,cards);
    evidence.set(candidate,result);return result;
  };
  const actionUse=suppressAction?undefined:read(owner).action();
  const part=claims?.[primaryKey(owner.kind)];
  const residuals=owners.filter(candidate=>!claims?.[primaryKey(candidate.kind)]).map(candidate=>({
    rows:()=>read(candidate).rows(),source:()=>read(candidate).source(),
  }));
  return {owner,part,actionUse,residuals,
    rows:()=>part?[]:read(owner).rows(),
    describesSource:()=>owners.some(candidate=>{const facts=read(candidate);return facts.source()!==undefined||!!actionUse&&facts.describesAction;})};
}
function localPrimaryResults(event:PublicGameEvent) {
  return localOwners.flatMap(owner=>owner.claims(event)?[{owner,part:owner.read(event)?.part}]:[]);
}
type LocalPrimaryResult = ReturnType<typeof localPrimaryResults>[number];
function localActionSource(part:PublicChroniclePart) {
  return !(part.receipt.kind==="temporaryProgramInstall"&&part.receipt.phase==="returned");
}
function claimLocalPrimary(claims:Claims, kind:LocalKind, part:PublicChroniclePart, source:CardDefinitionId) {
  claims[primaryKey(kind)]=part;
  if(localActionSource(part))claims.actionSourceDefinitionId=source;
}
function localOwnsAction(part:PublicChroniclePart) {
  const receipt=part.receipt;
  return receipt.kind==="runnerGripReturn" || part.step===0 &&
    (receipt.kind==="directStackInstall" || receipt.kind==="corpArchivesRecovery"&&receipt.phase==="opened" ||
      receipt.kind==="temporaryProgramInstall"&&receipt.phase==="source");
}
type LocalClaimMap = Map<PublicChroniclePart["receipt"]["kind"], PublicChroniclePart | undefined>;
const noLocalClaims: ReadonlyMap<PublicChroniclePart["receipt"]["kind"], PublicChroniclePart | undefined> = new Map();
function localListClaims(event: PublicGameEvent, owners: readonly LocalPrimaryResult[],
  cards?: PublicCardPresentationsById, language?: CardLanguage) {
  // Preserve diagnostic order, including a claimed but invalid local part.
  let claims: LocalClaimMap | undefined;
  const record = (kind: PublicChroniclePart["receipt"]["kind"], part: PublicChroniclePart | undefined) =>
    (claims ??= new Map()).set(kind, part);
  if (hasRevealedStackInstallClaim(event.publicPayload)) {
    const raw = (Array.isArray(event.publicPayload.chronicleParts) ? event.publicPayload.chronicleParts : [])
      .filter(part => part?.receipt?.kind === "revealedStackInstall");
    const part = raw.length === 1 ? readPublicChroniclePart(raw[0]) : undefined;
    record("revealedStackInstall", part && revealedStackInstallRenderable(event, readRevealedStackInstallReceipt(event,part), cards, language) ? part : undefined);
  }
  if (owners.length) {
    for (const kind of ["directStackInstall", "corpArchivesRecovery", "runnerGripReturn", "temporaryProgramInstall"] as const) {
      const local = owners.find(result => result.owner.kind === kind);
      if (local) record(kind, local.part);
    }
  }
  if (hasAgendaPurgeClaim(event)) record("agendaPurge", agendaPurgePart(event, cards, language)?.part);
  if (hasChosenExposureClaim(event)) record("exposure", chosenExposurePart(event, cards, language)?.part);
  if (hasRevealedSearchInstallClaim(event)) record("revealedSearchInstall", renderableSearchInstallPart(event, cards, language)?.part);
  return claims ?? noLocalClaims;
}
/** The support belongs to the exact accepted step and current list event.
 * Only the identical, uniquely accepted history event may claim its primary. */
function chroniclePrimaryPresentation(accepted: ReturnType<typeof projectChronicleSequences>, byId: ReadonlyMap<MatchEventId, PublicGameEvent>, cards?: PublicCardPresentationsById, language?: CardLanguage) {
  const matches = new Map<PublicGameEvent, PublicChroniclePart | undefined>();
  const support = new Map<ChronicleStep, boolean>();
  for (const {steps} of accepted.sequences) for (const step of steps) {
    const event = byId.get(step.event.eventId), part = step.part;
    if (!event) continue;
    const inspection = part.receipt.kind === "stackInspection";
    if (!inspection && part.receipt.kind !== "revealedStackInstall") continue;
    const facts = inspection ? readStackInspectionReceipt(event,part) : undefined;
    const reveal = !inspection ? readRevealedStackInstallReceipt(event,part) : undefined;
    support.set(step,inspection ? stackInspectionRenderable(part,facts,cards,language)
      : revealedStackInstallRenderable(event,reveal,cards,language));
    if (accepted.history.eventAt(step.event) !== event || !(inspection ? inspectionPrimaryMatches(event,part,facts) : reveal)) continue;
    matches.set(event,matches.has(event) ? undefined : part);
  }
  return {
    matchesPrimary(event: PublicGameEvent, part: PublicChroniclePart) {
      return matches.get(event) === part;
    }, support,
  };
}

function supported(step: ChronicleStep, event: PublicGameEvent, local: ReturnType<typeof localListClaims>) {
  const receipt = step.part.receipt;
  if (localOwners.some(owner => owner.kind === receipt.kind)) return samePublicEvent(event, step.event) && !!local.get(receipt.kind);
  if (receipt.kind === "agendaPurge" || receipt.kind === "revealedSearchInstall" || chosenExposureReceipt(step.part)) return !!local.get(receipt.kind);
  if (receipt.kind === "exposure" || receipt.kind === "freeMaintenance") return true;
  if (receipt.kind !== "effect") return false;
  const effect = exactEffect(event, receipt.effectId);
  return !!effect && !!simpleBoundEffectKey(effect) && typeof effect.amount === "number" &&
    Number.isSafeInteger(effect.amount) && effect.amount >= 0;
}
export function chronicleResultListPresentation(
  events: readonly PublicGameEvent[], accepted: ReturnType<typeof projectChronicleSequences>,
  cards?: PublicCardPresentationsById, language?: CardLanguage,
) {
  const byId = new Map(events.map(event => [event.eventId, event]));
  const {matchesPrimary,support} = chroniclePrimaryPresentation(accepted,byId,cards,language);
  // Scoped to this exact public view and invocation; never reuse a different revision.
  const localByEvent = new Map(events.map(event => {
    const owners = localPrimaryResults(event);
    return [event, { owners, claims: localListClaims(event, owners, cards, language) }];
  }));
  const localPrimaries = (event: PublicGameEvent) => localByEvent.get(event)?.owners ?? [];
  const localClaims = (event: PublicGameEvent) => localByEvent.get(event)!.claims;
  const nativeFor=(event:PublicGameEvent)=>{
    const native=byId.get(event.eventId);
    return native&&samePublicEvent(native,event)?native:event;
  };
  const listsByAnchor = new Map<MatchEventId, ResultListPlan[]>();
  const claimsByEvent = new Map<MatchEventId, Claims>();
  const reactionByEvent = new Map<MatchEventId, PublicGameEvent>();
  const presentations = accepted.sequences.flatMap(sequence =>
    sequence.condition === "continuous" ? [sequence] :
      sequence.steps.every(step=>step.part.receipt.kind==="runnerGripReturn" || step.part.receipt.kind==="corpArchivesRecovery" || step.part.receipt.kind==="temporaryProgramInstall" || step.part.receipt.kind==="directStackInstall" || step.part.receipt.kind==="agendaPurge" || step.part.receipt.kind==="stackInspection" || step.part.receipt.kind==="revealedStackInstall" || chosenExposureReceipt(step.part)) ?
        sequence.steps.filter(step=>!(step.part.receipt.kind==="exposure" && step.part.receipt.phase==="breachClosed")).map(step=>({steps:[step],condition:"continuous" as const,anchor:step.event})) : []);
  for (const sequence of presentations) {
    if (!sequence.anchor) continue;
    const first = sequence.steps[0]!;
    if (!isCardDefinitionId(first.part.sourceDefinitionId)) continue;
    const anchor = byId.get(sequence.anchor.eventId);
    if (!anchor) continue;
    const bound = sequence.steps.flatMap(step => {
      const event = byId.get(step.event.eventId);
      return event && (support.get(step) ?? supported(step, event, localClaims(event))) ? [{ step, event }] : [];
    });
    // Do not partly adopt an unsupported sequence or consume unproven facts.
    if (bound.length !== sequence.steps.length) continue;
    const action = anchor.publicPayload.actionType ?? anchor.type;
    const archivesRecovery=first.part.receipt.kind==="corpArchivesRecovery";
    const source = action === "activated_card_ability" || (archivesRecovery&&action==="trigger_ability") ? anchor.publicPayload.sourceDefinitionId
      : anchor.publicPayload.cardDefinitionId;
    const ownsAction = first.part.step === 0 &&
      !(first.part.receipt.kind==="exposure" && first.part.receipt.phase.startsWith("breach")) &&
      ((first.part.receipt.kind !== "stackInspection" && first.part.receipt.kind !== "revealedStackInstall") || matchesPrimary(anchor,first.part)) &&
      first.part.owner === anchor.publicPayload.actor &&
      first.part.sourceDefinitionId === source &&
      (action === "play_event" || action === "play_operation" || action === "activated_card_ability" || (archivesRecovery&&action==="trigger_ability") ||
       (action === "score_agenda" && first.part.receipt.kind==="agendaPurge"));
    const ownsInstallation = first.part.step === 0 && first.part.receipt.kind === "stackInspection" &&
      matchesPrimary(anchor,first.part) && action === "install_card" &&
      anchor.publicPayload.actor === first.part.owner && anchor.publicPayload.cardDefinitionId === first.part.sourceDefinitionId;
    const plan: ResultListPlan = {
      ...(ownsInstallation && {ownsInstallation:true}),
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
      if (receipt.kind === "revealedSearchInstall") {
        claims.revealedSearchInstall = true;
        claims.renderedSearchPrimary = true;
        claims.actionSourceDefinitionId = plan.sourceDefinitionId;
      }
      if (receipt.kind === "revealedStackInstall" && matchesPrimary(event,step.part)) {
        claims.revealedStackPrimary = step.part;
        claims.actionSourceDefinitionId = plan.sourceDefinitionId;
      }
      if (receipt.kind === "stackInspection") {
        if (matchesPrimary(event,step.part)) claims.inspectionPrimary = step.part;
        if ("effectId" in receipt) claims.effectIds.add(receipt.effectId);
      }
      const local=localPrimaries(event).find(result=>result.owner.kind===receipt.kind);
      if(local)claimLocalPrimary(claims,local.owner.kind,step.part,plan.sourceDefinitionId);
      if (receipt.kind === "agendaPurge") {
        claims.agendaPurgePrimary=step.part;
        claims.actionSourceDefinitionId=plan.sourceDefinitionId;
      }
      if (receipt.kind === "effect") claims.effectIds.add(receipt.effectId);
      if (receipt.kind === "freeMaintenance") {
        claims.freeMaintenance = true;
        for (const id of receipt.effectIds) claims.effectIds.add(id);
      }
      if (chosenExposureReceipt(step.part)) {
        claims.chosenExposurePrimary = step.part;
        if (!(receipt.kind==="exposure" && receipt.phase.startsWith("breach"))) claims.actionSourceDefinitionId = plan.sourceDefinitionId;
      } else if (receipt.kind === "exposure") {
        claims.exposure = true;
        if (receipt.measurementIndex !== undefined) claims.measurementIndexes.add(receipt.measurementIndex);
        if (event.publicPayload.exposePreventionDecision === "rez" || event.publicPayload.exposePreventionDecision === "use")
          reactionByEvent.set(event.eventId, event);
      }
      claimsByEvent.set(event.eventId, claims);
    }
  }
  // At a cut, gap or rejected link, each independently valid local receipt may
  // describe its own current facts, never reconstruct an earlier payment or find.
  for (const event of events) {
    const local = localClaims(event);
    if (!local.size) continue;
    const claims = claimsByEvent.get(event.eventId) ?? createClaims();
    claimsByEvent.set(event.eventId, claims);
    const anchored = listsByAnchor.get(event.eventId) ?? [];
    const register = (part: PublicChroniclePart, slot: ChronicleStep["slot"],
      sourceDefinitionId: CardDefinitionId, ownsAction: boolean,
      alreadyBound?: (part: PublicChroniclePart) => boolean) => {
      claims.ownsAction ||= ownsAction;
      if (alreadyBound && anchored.some(list => list.steps.some(entry => alreadyBound(entry.step.part)))) return;
      anchored.push({ sourceDefinitionId, owner: part.owner, anchor: event, startId: part.startId,
        ownsAction, steps: [{ step: { event: publicEventIdentity(event), part, slot }, event }] });
      listsByAnchor.set(event.eventId, anchored);
    };
    const stack = local.get("revealedStackInstall");
    if (!claims.revealedStackPrimary && stack && isCardDefinitionId(stack.sourceDefinitionId)) {
      const ownsAction = stack.step === 0;
      register(stack, "revealedStackInstall", stack.sourceDefinitionId, ownsAction, p => p.receipt.kind === "revealedStackInstall");
      claims.revealedStackPrimary = stack;
      claims.actionSourceDefinitionId = stack.sourceDefinitionId;
    }
    if (local.has("exposure")) {
      // A paid, local Korp reaction does not infer a prior Runner action.
      const reaction = hasScopedExposureClaim(event) ? scopeReaction(event) : undefined;
      const part = local.get("exposure");
      if (reaction && !part) reactionByEvent.set(event.eventId, event);
      if (!claims.chosenExposurePrimary && part && isCardDefinitionId(part.sourceDefinitionId)) {
        claims.chosenExposurePrimary = part;
        if (part.receipt.kind === "exposure" && part.receipt.phase === "breachClosed") continue;
        const breach = part.receipt.kind === "exposure" && part.receipt.phase.startsWith("breach");
        const ownsAction = part.step === 0 && !breach;
        register(part, "exposure", part.sourceDefinitionId, ownsAction, chosenExposureReceipt);
        if (!breach) claims.actionSourceDefinitionId = part.sourceDefinitionId;
      }
    }
    for (const {owner, part} of localPrimaries(event)) {
      if (!claims[primaryKey(owner.kind)] && part && isCardDefinitionId(part.sourceDefinitionId)) {
        const ownsAction = localOwnsAction(part);
        register(part, owner.kind, part.sourceDefinitionId, ownsAction);
        claimLocalPrimary(claims, owner.kind, part, part.sourceDefinitionId);
      }
    }
    const agenda = local.get("agendaPurge");
    if (!claims.agendaPurgePrimary && agenda && isCardDefinitionId(agenda.sourceDefinitionId)) {
      const ownsAction = agenda.step === 0 && event.type === "score_agenda";
      register(agenda, "agendaPurge", agenda.sourceDefinitionId, ownsAction);
      claims.agendaPurgePrimary = agenda;
      claims.actionSourceDefinitionId = agenda.sourceDefinitionId;
    }
    if (!local.has("revealedSearchInstall") || claims.revealedSearchInstall) continue;
    claims.revealedSearchInstall = true;
    const part = local.get("revealedSearchInstall");
    if (part && isCardDefinitionId(part.sourceDefinitionId)) {
      const source = part.sourceDefinitionId, ownsAction = part.step === 0;
      register(part, "revealedSearchInstall", source, ownsAction);
      claims.renderedSearchPrimary = true;
      claims.ownsAction = ownsAction;
      claims.actionSourceDefinitionId = source;
    }
  }
  function present(event: ChoiceEvent): ChoiceEvent {
    const inspection = hasStackInspectionClaim(byId.get(event.eventId) ?? event);
    if (inspection) event={...event,stackInspectionPrimaryHandled:true};
    if (hasRevealedStackInstallClaim((byId.get(event.eventId) ?? event).publicPayload))
      event={...event,revealedStackInstallPrimaryHandled:true};
    if (hasChosenExposureClaim(byId.get(event.eventId) ?? event))
      event = {...event,chosenExposurePrimaryHandled:true,...(hasHqBreachExposureClaim(byId.get(event.eventId) ?? event) && {hqBreachExposurePrimaryHandled:true as const})};
    const native=nativeFor(event);
    for(const {owner} of localPrimaries(native))
      event={...event,[handledKey(owner.kind)]:true,ownPayload:event.ownPayload??native.publicPayload};
    if (hasAgendaPurgeClaim(byId.get(event.eventId)??event)) event={...event,agendaPurgePrimaryHandled:true};
    const claims = claimsByEvent.get(event.eventId);
    if (!claims) return event;
    if (claims.revealedSearchInstall) event = withoutRevealedSearchInstallPrimary(event);
    const atomaryHeap=event.directStackInstallPrimaryHandled&&hasDirectHeapInstallClaim(event);
    const payload = event.runnerGripReturnPrimaryHandled ? stripRunnerGripReturnPrimary(event.publicPayload) :
      atomaryHeap ? stripDirectStackInstallPrimary(event.publicPayload) : { ...event.publicPayload };
    const claim = (key: keyof PublicGameEvent["publicPayload"]) => removeExplainedValue(payload, key);
    if (claims.effectIds.size && Array.isArray(payload.resolvedEffects))
      payload.resolvedEffects = payload.resolvedEffects.filter(effect => !claims.effectIds.has(effect.effectId));
    if (claims.measurementIndexes.size && Array.isArray(payload.iceMeasurementChanges)) {
      const remaining = payload.iceMeasurementChanges.filter((_, i) => !claims.measurementIndexes.has(i));
      if (remaining.length) payload.iceMeasurementChanges = remaining;
      else delete payload.iceMeasurementChanges;
    }
    if (claims.inspectionPrimary) {
      // The accepted existing primary binding matches the closed receipt.
      // Remove only its exact flat/nested mirrors, not independent effects.
      const receipt = claims.inspectionPrimary.receipt;
      if (receipt.kind !== "stackInspection") throw Error("chronicle_inspection_primary_unbound");
      const phase = receipt.phase;
      const keys = phase === "ordered" ? ["hiddenZoneAction","shufflePerformed","stackRemainderCount","stackRemainderPending"] as const :
        phase === "selected" ? ["hiddenZoneAction","privateLookCount","takenCardCount","paidCredits",
          "publicRevealKind","publicRevealDefinitionIds","shufflePerformed","stackRemainderCount","stackRemainderPending"] as const :
        phase === "empty" ? ["hiddenZoneAction","privateLookCount","takenCardCount"] as const :
          ["hiddenZoneAction","privateLookCount"] as const;
      for (const key of keys) claim(key);
    }
    if (claims.revealedStackPrimary) {
      const facts = readRevealedStackInstallReceipt(byId.get(event.eventId) ?? event, claims.revealedStackPrimary);
      if (!facts) throw Error("chronicle_revealed_stack_install_primary_unbound");
      // Only the accepted native primary facts and equal envelope mirrors
      // belong to this list; leave independent protection and MU receipts.
      if ("shownDefinitionIds" in facts) {
        for (const key of ["hiddenZoneAction","shownCardDefinitionIds","revealedCardDefinitionIds","revealCount",
          "revealedProgramCount","programFound","shufflePerformed","shuffled"] as const) claim(key);
      }
      if (facts.phase === "installed") {
        for (const key of ["installed","installedProgramCount","installedProgramDefinitionId","installCostPaid",
          "selfTrashed"] as const) claim(key);
        if (payload.installedCardDefinitionId === facts.selectedDefinitionId) claim("installedCardDefinitionId");
        if (payload.publicRevealDefinitionId === facts.selectedDefinitionId) {
          claim("publicRevealDefinitionId"); claim("publicRevealKind"); claim("revealKind");
        }
        if (facts.selfTrashed && payload.trashedCount === 1 && payload.trashedCardDefinitionIds === String(facts.sourceDefinitionId)) {
          claim("trashedCardDefinitionIds"); claim("trashedCount");
          if (payload.trashedCardDefinitionId === facts.sourceDefinitionId) claim("trashedCardDefinitionId");
        }
      }
      if (facts.phase === "empty") {claim("installedProgramCount");claim("selfTrashed");}
      event={...event,revealedStackInstallPrimaryAccepted:true};
    }
    if (event.chosenExposurePrimaryHandled) {
      // Quarantine only the exact current chosen primary display copy, not
      // independently reported effects or an unbound older exposure profile.
      const scope = hasScopedExposureClaim(byId.get(event.eventId) ?? event);
      if (scope || chosenExposureNativeMarker(payload.hiddenZoneAction)) {
        const keys = ["hiddenZoneAction","publicRevealKind","publicRevealDefinitionIds","publicRevealTitles",
          "revealedCount","exposedServerIds","exposedPositionKeys","exposedServerLabels"] as const;
        for (const key of [...keys,...(scope ? ["scopedFortExposureResolved","scopedFortExposureSourceDefinitionId","scopedFortExposureCount",
          "revealKind","exposePreventionDecision"] as const : [])]) {
          claim(key);
        }
      }
    }
    if(event.directStackInstallPrimaryHandled&&!atomaryHeap){
      // Only current direct-search facts are represented here, not another
      // family's MU/payment or independently resolved effects.
      const local=claims.directStackInstallPrimary;
      const keys=["hiddenZoneAction","runnerRecombinedInstallResolved","runnerRecombinedInstalled","runnerRecombinedSourceDefinitionId","runnerRecombinedReserveSpent","runnerRecombinedReserveReturned"] as const;
      if(local?.receipt.kind==="directStackInstall"){
        for(const key of keys)if(key!=="hiddenZoneAction"||payload.hiddenZoneAction==="p3_38_search_stack_install")claim(key);
        if(local.step===0&&payload.sourceTrashed===true&&payload.trashedCardDefinitionId===local.sourceDefinitionId){claim("sourceTrashed");claim("trashedCardDefinitionId");if(payload.publicRevealDefinitionId===local.sourceDefinitionId)claim("publicRevealDefinitionId");}
        if(local.receipt.phase==="selection"){claim("runnerRecombinedUninstalledDefinitionIds");claim("runnerRecombinedUninstalledCount");}
        if(local.receipt.phase==="unavailable"){for(const k of ["installed","shufflePerformed","shuffled","selectedCount"] as const)claim(k);}
        if(local.receipt.phase==="installed"){
          for(const k of ["publicRevealDefinitionId","publicRevealKind","installedProgramDefinitionId","installedCardDefinitionId","installed","installCostPaid","searchDestination","shufflePerformed","shuffled","selectedCount","selectedTargetServerId","selectedTargetIcePosition","selectedTargetDefinitionId","installedProgramSubtype"] as const)claim(k);
        }
      }
    }
    if(event.corpArchivesRecoveryPrimaryHandled){
      const native=byId.get(event.eventId)??event;
      const claim=(key:keyof PublicGameEvent["publicPayload"])=>{
        if(payload.targets?.[key]!==undefined){payload.targets={...payload.targets};delete payload.targets[key];}
        if(payload.amounts?.[key]!==undefined){payload.amounts={...payload.amounts};delete payload.amounts[key];}
        delete payload[key];};
      // These old movement/activation fields belong only to this current
      // receipt. The untouched local reader, not the legacy renderer, owns
      // the independently proven payment and movement in damaged claims.
      claim("hiddenZoneAction");
      for(const key of ["installedArchivesRecovery","installedArchivesRecoveryActions","installedArchivesRecoveryCredits",
        "corpArchivesRecoveryReveal","eligibleCount","archivesRevealCount","archivesRevealDefinitionIds","archivesRevealTitles","archivesRevealAgendaDefinitionIds","movedCount",
        "publicRevealDefinitionId","publicRevealDefinitionIds","publicRevealTitles","revealedCardInstanceIds","publicRevealKind","revealKind","targetCardDefinitionId","targetCardDefinitionIds",
        "corpOperationOrigin","corpOperationHostId","corpOperationHostDefinitionId","corpOperationHostPlayCredits","corpOperationHostPlayActions"] as const)claim(key);
      if(native.type!=="resolve_choice")claim("choiceKind");
      const source=readCorpArchivesRecoveryIndependentFacts(native).sourceDefinitionId;
      if(native.type==="resolve_choice"||source===undefined||native.publicPayload.cardDefinitionId!==source)claim("cardDefinitionId");
      if(source===undefined)claim("sourceDefinitionId");
      // The public catalog binds the source name, not a damaged text alias.
      claim("sourceTitle");claim("title");

    }
    if(event.temporaryProgramInstallPrimaryHandled){
      const native=byId.get(event.eventId)??event,p=native.publicPayload,local=claims.temporaryProgramInstallPrimary;
      const phase=local?.receipt.kind==="temporaryProgramInstall"?local.receipt.phase:undefined;
      const claim=(key:keyof PublicGameEvent["publicPayload"])=>{
        if(payload.targets?.[key]!==undefined){payload.targets={...payload.targets};delete payload.targets[key];}
        if(payload.amounts?.[key]!==undefined){payload.amounts={...payload.amounts};delete payload.amounts[key];}
        delete payload[key];};
      if(p.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_choice"||p.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_selected"||p.hiddenZoneAction==="p3_38_stack_or_trash_program_install"||p.hiddenZoneAction==="temporary_program_install_end_turn_return")claim("hiddenZoneAction");
      // Current primary aliases must not feed legacy inference. Actual independent
      // facts are validated against the untouched local payload by Shared.
      if(phase==="installed"||p.hiddenZoneAction==="p3_38_stack_or_trash_program_install"){
        for(const key of ["installedProgramDefinitionId","publicRevealDefinitionId","publicRevealKind","revealKind","searchReveal","searchDestination","searchShuffleAfter","shuffled","selectedCount","temporaryInstall"] as const)claim(key);
        if(p.abilityId==="runner_program_trash_before_install"||phase==="installed"&&local?.receipt.kind==="temporaryProgramInstall"&&local.receipt.phase==="installed"&&local.receipt.muTrashedDefinitionIds.length){claim("trashedCount");claim("trashedCardDefinitionIds");}
      }
      if(phase==="installed"||p.hiddenZoneAction==="p3_38_stack_or_trash_program_install"){
        claim("cardDefinitionId");
        if(!readTemporaryProgramInstallLocal(native)){claim("sourceDefinitionId");claim("sourceTitle");claim("title");}
      }
      if(phase==="returned"||p.hiddenZoneAction==="temporary_program_install_end_turn_return"){claim("returnedCount");claim("returnedCardDefinitionIds");claim("trashedCount");claim("trashedCardDefinitionIds");}
      if(phase==="memory"||p.abilityId==="runner_program_trash_before_install")claim("installDeferredForMemory");
      if(phase==="source"||phase==="selection"||phase==="memory"||p.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_choice"||p.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_selected"||p.installDeferredForMemory===true){
        for(const key of ["installedProgramDefinitionId","installedCardDefinitionId","publicRevealDefinitionId","publicRevealDefinitionIds","publicRevealTitles","revealedCardInstanceIds","publicRevealKind","revealKind","searchReveal","shuffled"] as const)claim(key);
        // Native opening names the actually played source; source/selection/MU
        // must never inherit an unproved candidate alias from a corrupt mirror.
        const openingCardProven=native.type==="play_event"&&!!readTemporaryProgramInstallIndependentFacts(native).payment;
        const sourceProven=native.type==="play_event"?openingCardProven&&p.sourceDefinitionId===p.cardDefinitionId&&(p.targets?.sourceDefinitionId===undefined||p.targets.sourceDefinitionId===p.sourceDefinitionId)&&(p.amounts?.sourceDefinitionId===undefined||p.amounts.sourceDefinitionId===p.sourceDefinitionId):!!readTemporaryProgramInstallLocal(native);
        if(!openingCardProven)claim("cardDefinitionId");
        if(!sourceProven){claim("sourceDefinitionId");claim("sourceTitle");if(!openingCardProven)claim("title");}
      }
    }
    if (event.agendaPurgePrimaryHandled) {
      // Only this ability's original primary copies, never the generic
      // score points, credit changes, resolvedEffects or actual hook facts.
      const keys=["hiddenZoneAction","agendaAbility","agendaPurgeInstallContract","publicRevealDefinitionIds",
        "publicRevealKind","revealKind","revealedCount","revealedIceCount","pendingTrashCount","installedIceCount",
        "installedIceDefinitionIds","installedIceServerLabels","trashedCount","trashedDefinitionIds",
        "agendaPurgeTargetChoiceCount","agendaPurgeRunnerReviewOpened","agendaPurgeRunnerReviewResolved",
        "agendaPurgeTargetChoiceOpened","agendaPurgeTargetChoiceResolved"] as const;
      for(const key of keys)claim(key);
      if(payload.abilityId==="agenda_purge")claim("abilityId");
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
  return { listsByAnchor, claimsByEvent, reactionByEvent, present, localClaims };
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
  const addInstalledPrice = (key: string, id: CardDefinitionId, credits: number) =>
    add(key, `${cardName(id,cards,t)} ${t("details.searchInstalled",{credits})}`,[id]);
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
    if (receipt.kind === "runnerGripReturn") {
      const facts = readRunnerGripReturnReceipt(event, step.part);
      if (!facts) throw Error("chronicle_runner_grip_return_receipt_invalid");
      for (const row of runnerGripReturnRows(readRunnerGripReturnIndependentFacts(event), t, cards)) rows.set(row.key, row);
    }
    if(receipt.kind==="corpArchivesRecovery"){
      const facts=readCorpArchivesRecoveryReceipt(event,step.part);
      if(!facts)throw Error("chronicle_corp_archives_recovery_receipt_invalid");
      rows.delete("archivesRecovery:progress");
      for(const row of corpArchivesRecoveryPrimaryRows(facts,t,cards))rows.set(row.key,row);
      if(facts.phase==="opened"){
        if(facts.origin.kind==="scored_agenda_hosted")add("archivesRecovery:host",t("resultList.archivesRecoveryHosted",{host:cardName(facts.origin.hostDefinitionId,cards,t)}),[facts.origin.hostDefinitionId]);
        add("archivesRecovery:progress",t(facts.profile.selection==="any"?"resultList.archivesRecoverySelectAny":"resultList.archivesRecoverySelect",{filter:facts.profile.filter}),[],true);
      }
    }
    if(receipt.kind==="temporaryProgramInstall"){
      const facts=readTemporaryProgramInstallReceipt(event,step.part);
      if(!facts)throw Error("chronicle_temporary_program_install_receipt_invalid");
      rows.delete("temporary:progress");for(const row of temporaryPrimaryRows(facts,t,cards))rows.set(row.key,row);
      if(facts.phase==="source"||facts.phase==="selection"||facts.phase==="memory")add("temporary:progress",t(facts.phase==="source"?"resultList.temporarySource":facts.phase==="selection"?"resultList.temporarySelection":"resultList.directMemory"),[],true);
    }
    if(receipt.kind==="directStackInstall") {
      const facts=readDirectStackInstallReceipt(event,step.part);
      if(!facts)throw Error("chronicle_direct_stack_install_receipt_invalid");
      if(facts.installCost==="heap_discount"){
        for(const row of directHeapRows(event,t,cards))rows.set(row.key,row);
        continue;
      }
      if(step.part.step===0){
        const paid=p.directStackInstallPaidCredits;
        if(typeof paid==="number"&&paid>0)add("direct:paid",t("resultList.paid",{amount:paid}));
        if(p.sourceTrashed===true)add("direct:trash",t("details.sourceTrashed",{source}));
      }
      if(facts.phase==="prepare")add("direct:progress",t("resultList.directUninstall"),[],true);
      else if(facts.phase==="selection"){
        rows.delete("direct:progress");
        const ids=facts.uninstalledDefinitionIds;
        if(ids&&facts.preShuffled===true)for(const row of directStackReturnRows(ids,t,cards))rows.set(row.key,row);
        add("direct:progress",t("resultList.searchOpen"),[],true);
      } else if(facts.phase==="memory")add("direct:progress",t("resultList.directMemory"),[],true);
      else if(facts.phase==="target")add("direct:progress",t("resultList.directTarget"),[],true);
      else if(facts.phase==="installed"||facts.phase==="unavailable"){
        if(facts.phase==="installed"){
          addInstalledPrice("direct:progress",facts.definitionId,facts.creditsPaid);
          addDirectInstallTarget(add,facts.target,t,cards);
        }else add("direct:progress",t("resultList.directUnavailable"));
        if(facts.reserveSpent!==undefined&&facts.reserveReturned!==undefined)add("direct:reserve",t("resultList.directReserve",{spent:facts.reserveSpent,returned:facts.reserveReturned}));
        add("direct:shuffle",t("details.searchShuffled"));
      }
    }
    if (receipt.kind === "revealedSearchInstall") {
      const facts = readRevealedSearchInstallReceipt(event, step.part);
      if (!facts) throw Error("chronicle_search_install_receipt_invalid");
      const phase = facts.phase;
      if (step.part.step === 0) {
        for (const row of searchBeginningRows(facts, source, revealedSearchInstallPart(event)?.sourceTrashed === true, t)) {
          const pending = row.key === "search:progress";
          add(pending ? row.key : `${prefix}:${row.key}`, row.text, [], pending);
        }
      }
      if (phase !== "opened") {
        if (step.part.step <= 1) {
          const ids = facts.foundDefinitionIds.filter(isCardDefinitionId);
          add("search:found", searchResultText(facts, cards, t), ids);
          rows.delete("search:progress");
        }
        if (phase === "offered") add("search:progress",t("details.searchOffered"),[],true);
        else if (phase === "installing") add("search:progress",t("details.searchInstalling"),[],true);
        else if (phase === "unavailable") add("search:progress",t("details.searchUnavailable"));
        else if (phase === "declined") add("search:progress",t("details.searchKept"));
        else if (phase === "installed" && "targetDefinitionId" in facts && isCardDefinitionId(facts.targetDefinitionId) && "installCredits" in facts && typeof facts.installCredits === "number") {
          const id = facts.targetDefinitionId;
          addInstalledPrice("search:progress",id,facts.installCredits);
        } else if (phase === "empty" || phase === "searched") rows.delete("search:progress");
      }
    }
    if (receipt.kind === "revealedStackInstall") {
      const facts = readRevealedStackInstallReceipt(event,step.part);
      if (!facts) throw Error("chronicle_revealed_stack_install_receipt_invalid");
      if ("shownDefinitionIds" in facts && !rows.has("stackReveal:shown")) {
        const ids = facts.shownDefinitionIds;
        add("stackReveal:shown",t("resultList.stackRevealShown",{
          count:ids.length,cards:ids.map(id=>cardName(id,cards,t)).join(", "),
        }),ids);
      }
      if (facts.phase === "opened") add("stackReveal:progress",t("resultList.stackRevealReview"),[],true);
      else if (facts.phase === "offered") add("stackReveal:progress",t("resultList.stackRevealChoose"),[],true);
      else if (facts.phase === "empty") {
        add("stackReveal:progress",t("resultList.stackRevealEmpty"));
        add("stackReveal:shuffle",t("details.searchShuffled"));
      } else if ("selectedDefinitionId" in facts) {
        const id=facts.selectedDefinitionId;
        if (facts.phase === "trash_prevention") add("stackReveal:progress",t("resultList.stackRevealProtection",{card:cardName(id,cards,t)}),[id],true);
        else if (facts.phase === "memory") add("stackReveal:progress",t("resultList.stackRevealMemory",{card:cardName(id,cards,t)}),[id],true);
        else if (facts.phase === "installed") {
          addInstalledPrice("stackReveal:progress",id,facts.installCredits);
          add("stackReveal:shuffle",t("details.searchShuffled"));
          if (facts.backupDefinitionId !== undefined) add("stackReveal:disposition",t("resultList.stackRevealSourceBackup",{backup:cardName(facts.backupDefinitionId,cards,t)}),[facts.backupDefinitionId]);
          else add("stackReveal:disposition",t(facts.selfTrashed?"resultList.stackRevealSourceTrashed":"resultList.stackRevealSourceRemains"));
        }
      }
    }
    if (receipt.kind === "stackInspection") {
      const facts = readStackInspectionReceipt(event, step.part);
      if (!facts) throw Error("chronicle_stack_inspection_receipt_invalid");
      if ("lookedCount" in facts) add("inspection:looked",
        facts.lookedCount === 0 ? t("resultList.inspectionEmpty") :
          t("resultList.inspectionLooked", {count:facts.lookedCount}));
      if (facts.phase === "opened") add("inspection:choice",t("resultList.inspectionOpen"),[],true);
      if (facts.phase === "selected") {
        rows.delete("inspection:choice");
        const ids = facts.foundDefinitionIds;
        add("inspection:found", ids.length ? t("details.stackInspectionAdded",{
          cards:ids.map(id=>cardName(id,cards,t)).join(", "), count:ids.length,
        }) : t("details.stackInspectionSkipped"),ids);
        if (ids.length) add("inspection:payment",t("resultList.paid",{amount:facts.paidCredits}));
        add("inspection:remainder", facts.remainder === "shuffled" ? t("details.searchShuffled") :
          facts.remainder === "ordering" ? t("details.stackInspectionOrderPending",{count:facts.remainderCount}) :
          facts.remainderCount === 0 ? t("resultList.inspectionNoRemainder") :
          t("details.stackInspectionBottomDone",{count:facts.remainderCount}),[],facts.remainder === "ordering");
      }
      if (facts.phase === "ordered") add("inspection:remainder",
        t("details.stackInspectionBottomDone",{count:facts.remainderCount}));
    }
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
    if(receipt.kind==="agendaPurge") {
      const facts=readAgendaPurgeReceipt(event,step.part);
      if(!facts)throw Error("chronicle_agenda_purge_receipt_invalid");
      if(facts.phase==="reviewOpened") {
        add("agendaPurge:count",t("resultList.agendaPurgeRevealedCount",{count:facts.revealedDefinitionIds.length}));
        for(const [i,id] of facts.revealedDefinitionIds.entries()) add(`agendaPurge:revealed:${i}`,t("resultList.agendaPurgeRevealed",{card:cardName(id,cards,t),position:i+1}),[id]);
        add("agendaPurge:review",t("resultList.agendaPurgeReview"),[],true);
      } else {
        rows.delete("agendaPurge:review");
        if(facts.phase==="targetsOpened") add("agendaPurge:targets",t("resultList.agendaPurgeTargets",{count:facts.installableCount}),[],true);
        else if(facts.phase==="resolved") {
          rows.delete("agendaPurge:targets");
          for(const result of facts.results) {
            if(result.kind==="trashed") add(`agendaPurge:result:${result.revealIndex}`,t("resultList.agendaPurgeTrashed",{card:cardName(result.definitionId,cards,t)}),[result.definitionId]);
            else {
              const location=result.kind==="installed"?exposedInstalledPosition(result.serverId,"ice",result.position,t):chronicleServerLabel(result.serverId,t);
              add(`agendaPurge:result:${result.revealIndex}`,t(result.kind==="installed"?"resultList.agendaPurgeInstalled":"resultList.agendaPurgeInterrupted",{card:cardName(result.definitionId,cards,t),location}),[result.definitionId]);
              if(result.installCreditsPaid || result.rezAdditionalCreditsPaid || result.rezAgendaPointsPaid)
                add(`agendaPurge:cost:${result.revealIndex}`,t("resultList.agendaPurgeAdditionalCosts",{install:result.installCreditsPaid,rez:result.rezAdditionalCreditsPaid,points:result.rezAgendaPointsPaid}));
            }
          }
          if(step.part.step===0) add("agendaPurge:count",t("resultList.agendaPurgeRevealedCount",{count:0}));
          add("agendaPurge:closed",t("resultList.agendaPurgeClosed"));
        }
      }
    } else if(chosenExposureReceipt(step.part)) {
      const facts=readChosenExposureReceipt(event,step.part);
      if (!facts) throw Error("chronicle_chosen_exposure_receipt_invalid");
      if ("scope" in facts) {
        if (typeof facts.paidCredits === "number") add(`${prefix}:play-cost`,t("resultList.paid",{amount:facts.paidCredits}));
        if (facts.phase === "scopeSelection") {
          add("exposure:selection",t(facts.scope === "all_ice_single_fort" ? "resultList.exposureFortSelectionOpen" : "resultList.exposureSelectionOpen"),[],true);
        } else {
          rows.delete("exposure:selection");
          rows.delete("exposure:prevention");
          if (facts.reaction?.decision === "pass")
            add(`${prefix}:reaction`,t("resultList.scopePreventionPassed"));
          else if (facts.reaction) {
            const reaction = facts.reaction;
            add(`${prefix}:reaction`,t(reaction.decision === "rez" ? "resultList.preventionRez" : "resultList.preventionPaid",{
              source:cardName(reaction.sourceDefinitionId,cards,t),amount:reaction.paidCredits}),[reaction.sourceDefinitionId]);
          }
          if (facts.phase === "scopePrevention")
            add("exposure:prevention",t("resultList.exposureOpen"),[],true);
          else if (facts.phase === "scopeReview" || facts.phase === "scopeResolved") {
            add("exposure:count",t("resultList.exposureSelectedCount",{count:facts.targets.length}));
            for (const [index,target] of facts.targets.entries())
              add(`exposure:target:${index}`,t("resultList.exposed",{card:cardName(target.definitionId,cards,t),
                location:exposedInstalledPosition(target.serverId,target.area,target.index,t)}),[target.definitionId]);
            if (facts.phase === "scopeReview") add("exposure:review",t("resultList.exposureReviewOpen"),[],true);
          } else if (facts.phase === "scopeClosed") {
            rows.delete("exposure:review");
            add("exposure:closed",t("resultList.scopeReviewFinished"));
          }
        }
      } else if (facts.phase==="breachReview" || facts.phase==="breachObserved") {
        add("exposure:count",t("resultList.exposureSelectedCount",{count:facts.targets.length}));
        for (const [index,target] of facts.observations.entries()) {
          const location=exposedInstalledPosition(target.serverId,target.area,target.index,t);
          const own=facts.targets.some(t=>t.definitionId===target.definitionId && t.serverId===target.serverId && t.area===target.area && t.index===target.index);
          add(`exposure:target:${index}`,t(own?"resultList.exposed":"resultList.exposurePriorObservation",{card:cardName(target.definitionId,cards,t),location}),[target.definitionId]);
        }
        if (facts.phase==="breachReview") add("exposure:review",t("resultList.exposureReviewOpen"),[],true);
      } else if (facts.phase==="breachClosed") {
        rows.delete("exposure:review");
      } else if (facts.phase === "selection" || facts.phase === "fortSelection") {
        add(`${prefix}:play-cost`,t("resultList.paid",{amount:facts.paidCredits}));
        if (facts.phase === "fortSelection") add("exposure:fort-selection",t("resultList.exposureFortSelectionOpen"),[],true);
        else add("exposure:selection",t("resultList.exposureSelectionOpen"),[],true);
      } else if (facts.phase === "fortSelected") {
        rows.delete("exposure:fort-selection");
        add("exposure:selection",t("resultList.exposureSelectionInFortOpen",{fort:chronicleServerLabel(facts.serverId,t)}),[],true);
      } else if ("targets" in facts && facts.targets) {
        rows.delete("exposure:fort-selection");
        rows.delete("exposure:selection");
        add("exposure:count",facts.phase === "fortTargetsSelected" && facts.targets.length === 0
          ? t("resultList.exposureSelectedEmptyFort",{fort:chronicleServerLabel(facts.serverId,t)})
          : t("resultList.exposureSelectedCount",{count:facts.targets.length}));
        for (const [index,target] of facts.targets.entries()) {
          const location=exposedInstalledPosition(target.serverId,target.area,target.index,t);
          add(`exposure:target:${index}`,t("resultList.exposed",{card:cardName(target.definitionId,cards,t),location}),[target.definitionId]);
        }
      }
    } else if(receipt.kind==="exposure") {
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
  const actionUse=plan.ownsAction ? plan.steps[0]?.step.part.receipt.kind==="revealedStackInstall"
    ? revealedStackInstallLocalActionUse(plan.anchor,t) : plan.steps[0]?.step.part.receipt.kind==="corpArchivesRecovery"
    ? corpArchivesRecoveryLocalActionUse(plan.anchor,t) : plan.steps[0]?.step.part.receipt.kind === "runnerGripReturn"
    ? runnerGripReturnLocalActionUse(plan.anchor,t) : plan.steps[0]?.step.part.receipt.kind==="directStackInstall"&&plan.steps[0].step.part.receipt.installCost==="heap_discount"
    ? directStackInstallLocalActionUse(plan.anchor,t) : actionUseFromPayload(plan.anchor.publicPayload,t) : undefined;
  const only=plan.steps.length===1 ? plan.steps[0] : undefined;
  const temporaryReturn=only?.step.part.receipt.kind==="temporaryProgramInstall" && only.step.part.receipt.phase==="returned";
  const standaloneTitle=only && !plan.ownsAction &&
    only.step.part.receipt.kind==="revealedSearchInstall" &&
    (only.step.part.step>1 || only.step.part.receipt.phase === "searched") &&
    only.step.part.status!=="open" && rows.size===1
      ? revealedSearchInstallStandaloneTitle(only.event,cards,t) : undefined;
  return {
    id:`${plan.anchor.eventId}:results:${plan.startId}`, category:plan.steps[0]?.step.part.receipt.kind==="agendaPurge"?"agenda":"card",importance:plan.ownsAction && action==="score_agenda"?"important":"normal",visibility:"public", actor:only?.step.part.receipt.kind==="revealedStackInstall" && only.step.part.step>0 && (plan.anchor.publicPayload.actor==="runner" || plan.anchor.publicPayload.actor==="corp") ? plan.anchor.publicPayload.actor : plan.owner,
    ...(actionUse ? {actionUse}:{}),title:temporaryReturn?t("resultList.temporaryReturnTitle"):standaloneTitle ?? t(plan.ownsAction && action==="score_agenda"?"resultList.agendaPurgeScored":plan.ownsAction && (action==="play_event"||action==="play_operation")?"resultList.played":plan.ownsAction && (action==="activated_card_ability"||action==="trigger_ability"&&plan.steps[0]?.step.part.receipt.kind==="corpArchivesRecovery")?"resultList.activated":"resultList.source",{source}),
    ...(!temporaryReturn&&{cardDefinitionId:plan.sourceDefinitionId,cardTitle:source}),cardDetailLines:[],chips:[],groupLabel:t(plan.steps[0]?.step.part.receipt.kind==="agendaPurge"?"group.agenda":"group.card"),
    ...(!standaloneTitle && {resultLines:[...rows.values()]}),
  };
}

function scopeReaction(event: PublicGameEvent) {
  const p=event.publicPayload;
  const reaction=readScopeExposureReaction(p.exposureScopeReaction);
  return p.actor==="corp" && event.type==="resolve_choice" &&
    (p.actionType===undefined || p.actionType===event.type) &&
    reaction && reaction.decision===p.exposePreventionDecision &&
    (reaction.decision!=="use" || reaction.paidCredits===p.paidCredits) &&
    (reaction.decision!=="rez" || p.exposurePreventionRez===undefined ||
      (p.exposurePreventionRez.sourceDefinitionId===reaction.sourceDefinitionId &&
       p.exposurePreventionRez.paidCredits===reaction.paidCredits)) ? reaction : undefined;
}
export function formatExposureReaction(event: PublicGameEvent,cards:PublicCardPresentationsById|undefined,t:ChronicleTranslate):ChronicleItem|undefined {
  const p=event.publicPayload, rez=p.exposurePreventionRez;
  const scoped=hasScopedExposureClaim(event) ? scopeReaction(event) : undefined;
  if (hasScopedExposureClaim(event) && !scoped) return;
  if (scoped?.decision === "pass") return {
    id:`${event.eventId}:exposure-reaction`,category:"card",importance:"normal",visibility:"public",actor:"corp",
    title:t("resultList.scopePreventionPassed"),chips:[],cardDetailLines:[],groupLabel:t("group.card"),
  };
  const source=scoped ? scoped.sourceDefinitionId : rez?.sourceDefinitionId??(isCardDefinitionId(p.sourceDefinitionId)?p.sourceDefinitionId:undefined);
  const paid=scoped ? scoped.paidCredits : rez?.paidCredits??p.paidCredits;
  if(!isCardDefinitionId(source) || typeof paid!=="number" || !Number.isSafeInteger(paid) || paid<0)
    throw Error("chronicle_exposure_reaction_payment_unbound");
  const title=cardName(source,cards,t);
  return {id:`${event.eventId}:exposure-reaction`,category:"card",importance:"normal",visibility:"public",actor:"corp",
    title:t((scoped?.decision==="rez" || rez)?"resultList.preventionRez":"resultList.preventionPaid",{source:title,amount:paid}),
    cardDefinitionId:source,cardTitle:title,chips:[],cardDetailLines:[],groupLabel:t("group.card")};
}
