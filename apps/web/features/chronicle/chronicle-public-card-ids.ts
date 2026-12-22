import { payloadAbilityId } from "../actions/action-payload";
import {
  FORGED_ACTIVATION_ORDERS_ID,
  HACKER_TRACKER_CENTRAL_ID,
  INVESTMENT_FIRM_ID,
} from "./model/card-ids";
import {
  isCardDefinitionId,
  readPublicChronicleSequence,
  type CardDefinitionId,
  type PublicGameEvent,
} from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../cards/card-definition-id";
import { traceLinkPaymentSources } from "./model/trace-link-payment-chronicle";

export function publicChronicleCardDefinitionIds(
  event: PublicGameEvent,
): CardDefinitionId[] {
  const ids = new Set<CardDefinitionId>();
  const { chronicleSequence, ...otherPayload } = event.publicPayload;
  collectPublicCardDefinitionIds(otherPayload, ids);
  const sequence = readPublicChronicleSequence(chronicleSequence);
  if (sequence) {
    ids.add(sequence.source);
    if (sequence.family === "paid_hq_review") ids.add(sequence.data.paidCard);
    else for (const id of sequence.data.revealed) ids.add(id);
  }
  if (payloadAbilityId(event.publicPayload) === "force_rez_or_trash_ice")
    ids.add(FORGED_ACTIVATION_ORDERS_ID);
  if (event.publicPayload.creditGainReplacement?.opened)
    ids.add(INVESTMENT_FIRM_ID);
  if (typeof event.publicPayload.hackerTrackerCountersAdded === "number")
    ids.add(HACKER_TRACKER_CENTRAL_ID);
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
