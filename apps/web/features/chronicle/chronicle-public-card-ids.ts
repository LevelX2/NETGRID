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
  readTemporaryProgramInstallIndependentFacts, readTemporaryProgramInstallLocal, readTemporaryProgramInstallReceipt, readPublicChroniclePart,
  type CardDefinitionId,
  type PublicGameEvent,
} from "@netgrid/shared";
import { hasCorpArchivesRecoveryClaim, hasRunnerGripReturnClaim } from "./model/resolved-choices";
import { cardDefinitionIdsFromCsv } from "../cards/card-definition-id";
import {
  breakCostReceipt,
  breakCostReceiptProblem,
} from "./model/breaker-payment";
import { maintenancePaymentParts } from "./model/maintenance-payment-chronicle";
import { rezPayment } from "./model/rez-payment";
import { traceLinkPaymentSources } from "./model/trace-link-payment-chronicle";

export function publicChronicleCardDefinitionIds(
  event: PublicGameEvent,
): CardDefinitionId[] {
  // A damaged break receipt is represented by its own neutral diagnostic.
  // This collector is also called before formatting, including sound cues.
  const rewind = readRunRewind(event);
  if (breakCostReceiptProblem(event) || rewind === "invalid") return [];
  const breakCost = breakCostReceipt(event);
  const ids = new Set<CardDefinitionId>();
  const payload=event.publicPayload;
  const temporary=payload.temporaryProgramInstallPhase!==undefined||payload.temporaryProgramInstallLocal!==undefined||payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_choice"||payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_selected"||payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install"||(Array.isArray(payload.chronicleParts)&&payload.chronicleParts.some(part=>part?.receipt?.kind==="temporaryProgramInstall"));
  if(temporary){
    const scoped:PublicGameEvent["publicPayload"]={...payload,targets:{...payload.targets},amounts:{...payload.amounts}};
    for(const key of ["installedProgramDefinitionId","installedCardDefinitionId","publicRevealDefinitionId","publicRevealDefinitionIds","publicRevealTitles","returnedCardDefinitionIds","trashedCardDefinitionIds"] as const){delete scoped[key];delete scoped.targets?.[key];delete scoped.amounts?.[key];}
    const local=readTemporaryProgramInstallIndependentFacts(event);
    const openingCardProven=event.type==="play_event"&&!!local.payment;
    const sourceProven=event.type==="play_event"?openingCardProven&&payload.sourceDefinitionId===payload.cardDefinitionId&&(payload.targets?.sourceDefinitionId===undefined||payload.targets.sourceDefinitionId===payload.sourceDefinitionId)&&(payload.amounts?.sourceDefinitionId===undefined||payload.amounts.sourceDefinitionId===payload.sourceDefinitionId):!!readTemporaryProgramInstallLocal(event);
    if(!openingCardProven){delete scoped.cardDefinitionId;delete scoped.targets?.cardDefinitionId;delete scoped.amounts?.cardDefinitionId;}
    if(!sourceProven){delete scoped.sourceDefinitionId;delete scoped.targets?.sourceDefinitionId;delete scoped.amounts?.sourceDefinitionId;}
    collectPublicCardDefinitionIds(scoped,ids);
    if(local.installed)ids.add(local.installed.definitionId);
    for(const id of local.muTrashedDefinitionIds??[])ids.add(id);
    for(const id of local.returnedDefinitionIds??[])ids.add(id);
    const parts=(Array.isArray(payload.chronicleParts)?payload.chronicleParts:[]).filter(part=>part?.receipt?.kind==="temporaryProgramInstall");
    const part=parts.length===1?readPublicChroniclePart(parts[0]):undefined;
    const receipt=part&&readTemporaryProgramInstallReceipt(event,part);
    if(receipt?.phase==="returned")for(const entry of receipt.results){ids.add(entry.sourceDefinitionId);ids.add(entry.definitionId);for(const id of entry.trashedDefinitionIds)ids.add(id);}
    for(const id of local.hostTrashedDefinitionIds??[])ids.add(id);
  } else if (hasRunnerGripReturnClaim(event)) {
    const scoped = stripRunnerGripReturnPrimary(payload);
    collectPublicCardDefinitionIds(scoped, ids);
    const independent = readRunnerGripReturnIndependentFacts(event);
    if (independent.sourceDefinitionId !== undefined) ids.add(independent.sourceDefinitionId);
    if (independent.movement) ids.add(independent.movement.returnedDefinitionId);
  }else if(hasCorpArchivesRecoveryClaim(payload)){
    // Own archive recovery identities can only come from Shared's local
    // witnesses. Other effect definitions still belong to their native owner.
    // A foreign Grip Return Local cannot own this Archives receipt, but
    // its unproven aliases still must not enter the generic collector.
    const scoped:PublicGameEvent["publicPayload"]=payload.runnerGripReturnLocal!==undefined
      ? stripRunnerGripReturnPrimary(payload)
      : {...payload,targets:{...payload.targets},amounts:{...payload.amounts}};
    for(const key of ["cardDefinitionId","sourceDefinitionId","corpOperationHostId","corpOperationHostDefinitionId",
      "archivesRevealDefinitionIds","archivesRevealAgendaDefinitionIds","publicRevealDefinitionId","publicRevealDefinitionIds","targetCardDefinitionId","targetCardDefinitionIds"] as const){
      delete scoped[key];delete scoped.targets?.[key];delete scoped.amounts?.[key];
    }
    collectPublicCardDefinitionIds(scoped,ids);
    const local=readCorpArchivesRecoveryLocal(event);
    if(local){
      ids.add(local.sourceDefinitionId);
      if(local.phase==="opened"&&local.origin.kind==="scored_agenda_hosted")ids.add(local.origin.hostDefinitionId);
    }
    const independent=readCorpArchivesRecoveryIndependentFacts(event);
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
    if (key === "chronicleParts" || key === "runnerGripReturnLocal" || key === "corpArchivesRecoveryLocal" || key === "temporaryProgramInstallLocal" || key === "breakCostReceipt" || key === "rezzedIceRewind") continue;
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
