import type { AccessPresentationId } from "../actions/access-reveal-ui";
import {
  isCardDefinitionId,
  samePublicEvent,
  type PublicEventIdentity,
  type PublicGameEvent,
} from "@netgrid/shared";

export function appendPendingAccessPresentationEvents(
  current: PublicGameEvent[],
  incoming: PublicGameEvent[],
  dismissedEventIds: AccessPresentationId[],
): PublicGameEvent[] {
  const seen = new Set([
    ...dismissedEventIds,
    ...current.map((event) => event.eventId),
  ]);
  const appended = [...current];
  for (const event of incoming) {
    if (seen.has(event.eventId) || !isPublicCardAccessEvent(event)) continue;
    seen.add(event.eventId);
    appended.push(event);
  }
  return appended;
}

export function dismissPendingAccessPresentationEvent(
  current: PublicGameEvent[],
  identity: PublicEventIdentity,
): PublicGameEvent[] {
  return current.filter((event) => !samePublicEvent(event, identity));
}

function isPublicCardAccessEvent(event: PublicGameEvent): boolean {
  return (
    event.publicPayload.actionType === "access_card" &&
    isCardDefinitionId(event.publicPayload.cardDefinitionId) &&
    nonEmptyString(event.publicPayload.title)
  );
}

function nonEmptyString(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}
