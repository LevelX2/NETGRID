import { readRunRewind } from "./model/chronicle-run-rewind";
import { payloadAbilityId } from "../actions/action-payload";
import {
  FORGED_ACTIVATION_ORDERS_ID,
  HACKER_TRACKER_CENTRAL_ID,
  INVESTMENT_FIRM_ID,
} from "./model/card-ids";
import {
  isCardDefinitionId,
  type CardDefinitionId,
  type PublicGameEvent,
} from "@netgrid/shared";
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
  collectPublicCardDefinitionIds(event.publicPayload, ids);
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
    if (key === "chronicleParts" || key === "breakCostReceipt" || key === "rezzedIceRewind") continue;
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
