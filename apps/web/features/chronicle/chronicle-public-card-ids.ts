import { RunPaymentScope, runDecisionPaymentProblem } from "./model/run-credit-payment";
import { readRunRewind } from "./model/chronicle-run-rewind";
import { payloadAbilityId } from "../actions/action-payload";
import {
  FORGED_ACTIVATION_ORDERS_ID,
  HACKER_TRACKER_CENTRAL_ID,
  INVESTMENT_FIRM_ID,
} from "./model/card-ids";
import {
  isCardDefinitionId,
  readCorpArchivesRecoveryLocal, readCorpArchivesRecoveryIndependentFacts,
  readRunnerGripReturnIndependentFacts, stripRunnerGripReturnPrimary,
  hasDirectHeapInstallPrimary, readDirectStackInstallIndependentFacts, stripDirectStackInstallPrimary,
  readDirectStackInstallReceipt, readDirectStackInstallReturns, readDirectStackInstallSourceTrash,
  readTemporaryProgramInstallIndependentFacts, readTemporaryProgramInstallLocal, readTemporaryProgramInstallReceipt, readPublicChroniclePart,
  type CardDefinitionId,
  type PublicGameEvent,
} from "@netgrid/shared";
import { hasCorpArchivesRecoveryEventClaim, hasRunnerGripReturnClaim, hasDirectHeapInstallClaim, hasDirectStackInstallStackMarker, type ChoiceEvent } from "./model/resolved-choices";
import { cardDefinitionIdsFromCsv } from "../cards/card-definition-id";
import {
  breakCostReceipt,
  breakCostReceiptProblem,
} from "./model/breaker-payment";
import { maintenancePaymentParts } from "./model/maintenance-payment-chronicle";
import { rezPayment } from "./model/rez-payment";
import { traceLinkPaymentSources } from "./model/trace-link-payment-chronicle";

export function publicChronicleCardDefinitionIds(
  event: ChoiceEvent,
  // Also used as an Array.flatMap callback by independent consumers.
  scopeOrIndex?: RunPaymentScope | number,
): CardDefinitionId[] {
  // A damaged break receipt is represented by its own neutral diagnostic.
  // This collector is also called before formatting, including sound cues.
  const rewind = readRunRewind(event);
  if (breakCostReceiptProblem(event) || rewind === "invalid" || runDecisionPaymentProblem(event, scopeOrIndex instanceof RunPaymentScope ? scopeOrIndex : undefined)) return [];
  const breakCost = breakCostReceipt(event);
  const ids = new Set<CardDefinitionId>();
  const raw=event.ownPayload??event.publicPayload;
  const native={...event,publicPayload:raw};
  const atomaryHeap=hasDirectHeapInstallClaim(event);
  // A stray atomary Local must not leak its primary aliases through the
  // existing valid foreign receipt's generic collector.
  const foreignHeap=!atomaryHeap&&hasDirectHeapInstallPrimary(raw);
  const foreignTemporary=foreignHeap?readTemporaryProgramInstallLocal(native):undefined;
  const foreignStack=foreignHeap&&hasDirectStackInstallStackMarker(raw);
  const payload=foreignHeap&&(hasCorpArchivesRecoveryEventClaim(event)||hasRunnerGripReturnClaim(event)||foreignTemporary||foreignStack)
    ? stripDirectStackInstallPrimary(event.publicPayload)
    : event.publicPayload;
  const ownerEvent=foreignHeap?native:event;
  const temporary=payload.temporaryProgramInstallPhase!==undefined||payload.temporaryProgramInstallLocal!==undefined||payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_choice"||payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_selected"||payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install"||(Array.isArray(payload.chronicleParts)&&payload.chronicleParts.some(part=>part?.receipt?.kind==="temporaryProgramInstall"));
  if(atomaryHeap){
    let scoped=stripDirectStackInstallPrimary(payload);
    if(raw.runnerGripReturnLocal!==undefined&&!hasRunnerGripReturnClaim(event))scoped=stripRunnerGripReturnPrimary(scoped);
    if(raw.corpArchivesRecoveryLocal!==undefined&&!hasCorpArchivesRecoveryEventClaim(event))scoped=withoutArchivesCardAliases(scoped);
    if(raw.temporaryProgramInstallLocal!==undefined&&!readTemporaryProgramInstallLocal(native))scoped=withoutTemporaryCardAliases(scoped);
    collectPublicCardDefinitionIds(scoped,ids);
    const facts=readDirectStackInstallIndependentFacts(native);
    if(facts.sourceDefinitionId!==undefined)ids.add(facts.sourceDefinitionId);
    for(const id of facts.installationPayment?.sourceDefinitionIds??[])ids.add(id);
    if(facts.movement){
      ids.add(facts.movement.definitionId);
      if(facts.movement.host)ids.add(facts.movement.host.definitionId);
      if(facts.movement.target?.kind==="ice"&&facts.movement.target.definitionId!==undefined)ids.add(facts.movement.target.definitionId);
    }
  }else if(foreignStack){
    // A foreign atom Local may have overwritten the sole old Stack Local.
    // Keep the genuine non-primary effects, but never reconstruct its source
    // or selected program from the corrupted carrier or raw aliases.
    const scoped:PublicGameEvent["publicPayload"]={...payload,targets:{...payload.targets},amounts:{...payload.amounts}};
    // The existing independent returned-program reader, not its raw CSV,
    // owns the Stack-profile identities when its Local was replaced.
    for(const key of ["runnerRecombinedSourceDefinitionId","runnerRecombinedUninstalledDefinitionIds"] as const){
      delete scoped[key];delete scoped.targets?.[key];delete scoped.amounts?.[key];
    }
    collectPublicCardDefinitionIds(scoped,ids);
    const candidates=(Array.isArray(raw.chronicleParts)?raw.chronicleParts:[]).filter(part=>part?.receipt?.kind==="directStackInstall"&&part.receipt.installCost!=="heap_discount");
    const facts=candidates.length===1?readDirectStackInstallReceipt(native,candidates[0]!):undefined;
    if(facts&&facts.installCost!=="heap_discount"){
      ids.add(facts.sourceDefinitionId);
      if(facts.phase==="installed"){
        ids.add(facts.definitionId);
        if(facts.target?.kind==="ice"&&facts.target.definitionId!==undefined)ids.add(facts.target.definitionId);
      }
    }
    const returned=readDirectStackInstallReturns(native);
    for(const id of returned?.definitionIds??[])ids.add(id);
    if(readDirectStackInstallSourceTrash(native)&&isCardDefinitionId(raw.sourceDefinitionId))ids.add(raw.sourceDefinitionId);
  }else if(temporary){
    const scoped=withoutTemporaryCardAliases(payload);
    const local=readTemporaryProgramInstallIndependentFacts(ownerEvent);
    const openingCardProven=event.type==="play_event"&&!!local.payment;
    const sourceProven=event.type==="play_event"?openingCardProven&&payload.sourceDefinitionId===payload.cardDefinitionId&&(payload.targets?.sourceDefinitionId===undefined||payload.targets.sourceDefinitionId===payload.sourceDefinitionId)&&(payload.amounts?.sourceDefinitionId===undefined||payload.amounts.sourceDefinitionId===payload.sourceDefinitionId):!!readTemporaryProgramInstallLocal(ownerEvent);
    if(!openingCardProven){delete scoped.cardDefinitionId;delete scoped.targets?.cardDefinitionId;delete scoped.amounts?.cardDefinitionId;}
    if(!sourceProven){delete scoped.sourceDefinitionId;delete scoped.targets?.sourceDefinitionId;delete scoped.amounts?.sourceDefinitionId;}
    collectPublicCardDefinitionIds(scoped,ids);
    if(foreignTemporary)ids.add(foreignTemporary.sourceDefinitionId);
    if(local.installed)ids.add(local.installed.definitionId);
    for(const id of local.muTrashedDefinitionIds??[])ids.add(id);
    for(const id of local.returnedDefinitionIds??[])ids.add(id);
    const parts=(Array.isArray(payload.chronicleParts)?payload.chronicleParts:[]).filter(part=>part?.receipt?.kind==="temporaryProgramInstall");
    const part=parts.length===1?readPublicChroniclePart(parts[0]):undefined;
    const receipt=part&&readTemporaryProgramInstallReceipt(ownerEvent,part);
    if(receipt?.phase==="returned")for(const entry of receipt.results){ids.add(entry.sourceDefinitionId);ids.add(entry.definitionId);for(const id of entry.trashedDefinitionIds)ids.add(id);}
    for(const id of local.hostTrashedDefinitionIds??[])ids.add(id);
  } else if (hasRunnerGripReturnClaim(event)) {
    const scoped = stripRunnerGripReturnPrimary(payload);
    collectPublicCardDefinitionIds(scoped, ids);
    const independent = readRunnerGripReturnIndependentFacts(ownerEvent);
    if (independent.sourceDefinitionId !== undefined) ids.add(independent.sourceDefinitionId);
    if (independent.movement) ids.add(independent.movement.returnedDefinitionId);
  }else if(hasCorpArchivesRecoveryEventClaim(event)){
    // Own archive recovery identities can only come from Shared's local
    // witnesses. Other effect definitions still belong to their native owner.
    // A foreign Grip Return Local cannot own this Archives receipt, but
    // its unproven aliases still must not enter the generic collector.
    const scoped:PublicGameEvent["publicPayload"]=payload.runnerGripReturnLocal!==undefined
      ? stripRunnerGripReturnPrimary(payload)
      : {...payload,targets:{...payload.targets},amounts:{...payload.amounts}};
    collectPublicCardDefinitionIds(withoutArchivesCardAliases(scoped),ids);
    const local=readCorpArchivesRecoveryLocal(ownerEvent);
    if(local){
      ids.add(local.sourceDefinitionId);
      if(local.phase==="opened"&&local.origin.kind==="scored_agenda_hosted")ids.add(local.origin.hostDefinitionId);
    }
    const independent=readCorpArchivesRecoveryIndependentFacts(ownerEvent);
    if(independent.sourceDefinitionId!==undefined)ids.add(independent.sourceDefinitionId);
    for(const id of independent.movement?.revealedDefinitionIds??[])ids.add(id);
  }else collectPublicCardDefinitionIds(payload, ids);
  if (rewind) {
    ids.add(rewind.sourceDefinitionId);
    if (rewind.stage !== "miss" && rewind.target.kind === "installed" && rewind.target.definitionId !== undefined)
      ids.add(rewind.target.definitionId);
  }
  if (breakCost) {
    ids.add(breakCost.iceDefinitionId);
    for (const source of breakCost.sources) ids.add(source.sourceDefinitionId);
  }
  const taxSource = event.publicPayload.encounterTaxSource;
  if (isCardDefinitionId(taxSource)) ids.add(taxSource);
  if (payloadAbilityId(event.publicPayload) === "force_rez_or_trash_ice")
    ids.add(FORGED_ACTIVATION_ORDERS_ID);
  if (
    event.publicPayload.creditGainReplacement?.opened ||
    event.publicPayload.creditGainReplacement?.resolved?.redirectedCredits === 0
  )
    ids.add(INVESTMENT_FIRM_ID);
  if (
    typeof event.publicPayload.hackerTrackerCountersAdded === "number" ||
    typeof event.publicPayload.hackerTrackerCountersSpent === "number"
  )
    ids.add(HACKER_TRACKER_CENTRAL_ID);
  for (const source of maintenancePaymentParts(event.publicPayload)?.sources ??
    [])
    if (source.amount) ids.add(source.definitionId);
  for (const source of rezPayment(event)?.contributions ?? [])
    ids.add(source.sourceDefinitionId);
  for (const source of traceLinkPaymentSources(event.publicPayload))
    ids.add(source.sourceDefinitionId);
  return Array.from(ids);
}

function withoutTemporaryCardAliases(payload:PublicGameEvent["publicPayload"]){
  const scoped:PublicGameEvent["publicPayload"]={...payload,targets:{...payload.targets},amounts:{...payload.amounts}};
  for(const key of ["installedProgramDefinitionId","installedCardDefinitionId","publicRevealDefinitionId","publicRevealDefinitionIds","publicRevealTitles","returnedCardDefinitionIds","trashedCardDefinitionIds"] as const){
    delete scoped[key];delete scoped.targets?.[key];delete scoped.amounts?.[key];
  }
  return scoped;
}
/** Existing Archives card-reference quarantine, also used when an
 * unrelated malformed Archives Local accompanies a valid atomary install. */
function withoutArchivesCardAliases(payload:PublicGameEvent["publicPayload"]){
  const scoped:PublicGameEvent["publicPayload"]={...payload,targets:{...payload.targets},amounts:{...payload.amounts}};
  for(const key of ["cardDefinitionId","sourceDefinitionId","corpOperationHostId","corpOperationHostDefinitionId",
    "archivesRevealDefinitionIds","archivesRevealAgendaDefinitionIds","publicRevealDefinitionId","publicRevealDefinitionIds","targetCardDefinitionId","targetCardDefinitionIds"] as const){
    delete scoped[key];delete scoped.targets?.[key];delete scoped.amounts?.[key];
  }
  return scoped;
}
function collectPublicCardDefinitionIds(
  value: unknown,
  ids: Set<CardDefinitionId>,
): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const entry of value) collectPublicCardDefinitionIds(entry, ids);
    return;
  }
  for (const [key, entry] of Object.entries(value)) {
    // Only the original receipt can disclose a card, never its sequence reference.
    if (key === "chronicleParts" || key === "directStackInstallLocal" || key === "runnerGripReturnLocal" || key === "corpArchivesRecoveryLocal" || key === "temporaryProgramInstallLocal" || key === "breakCostReceipt" || key === "rezzedIceRewind") continue;
    if (key.endsWith("DefinitionId") && isCardDefinitionId(entry)) {
      ids.add(entry);
    } else if (key.endsWith("DefinitionIds")) {
      const definitionIds = Array.isArray(entry)
        ? entry.filter(isCardDefinitionId)
        : cardDefinitionIdsFromCsv(entry);
      for (const definitionId of definitionIds) ids.add(definitionId);
    }
    collectPublicCardDefinitionIds(entry, ids);
  }
}
