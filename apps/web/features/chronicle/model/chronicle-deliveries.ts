import {
  publicEventIdentity,
  samePublicEvent,
  type MatchEventId,
  type PublicEventIdentity,
  type PublicGameEvent,
} from "@netgrid/shared";

export type ChronicleDeliveryDiagnostic = PublicEventIdentity & {
  code: "conflicting_delivery" | "ambiguous_history" | "outside_history";
};

type Accepted = {
  events: PublicGameEvent[];
  context: PublicGameEvent[];
  diagnostic?: never;
};

// Compare only repeated wire deliveries. Object order is immaterial, but
// changing the order of effects or omitting a receipt changes the facts.
function facts(event: PublicGameEvent) {
  const { chronicleTurnSide, chronicleTurnNumber, ...payload } =
    event.publicPayload;
  return JSON.stringify(
    [
      event.type,
      event.stateVersionBefore,
      event.stateVersionAfter,
      event.turnSerial,
      event.visibilityClass,
      payload,
    ],
    (_, value: unknown) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value).sort(([a], [b]) =>
              a < b ? -1 : a > b ? 1 : 0,
            ),
          )
        : value,
  );
}

// visibleEventTail adds the public turn context as one pair. Never union
// arbitrary payloads, even when the identity matches.
function reconcile(a: PublicGameEvent, b: PublicGameEvent) {
  if (a === b) return a;
  if (facts(a) !== facts(b)) return;
  const left = a.publicPayload;
  const right = b.publicPayload;
  if (
    left.chronicleTurnNumber === right.chronicleTurnNumber &&
    left.chronicleTurnSide === right.chronicleTurnSide
  )
    return a;
  if (
    left.chronicleTurnNumber === undefined &&
    left.chronicleTurnSide === undefined &&
    right.chronicleTurnNumber !== undefined &&
    right.chronicleTurnSide !== undefined
  )
    return b;
  if (
    right.chronicleTurnNumber === undefined &&
    right.chronicleTurnSide === undefined &&
    left.chronicleTurnNumber !== undefined &&
    left.chronicleTurnSide !== undefined
  )
    return a;
  return;
}

/**
 * The accepted snapshot (or replay prefix) is authoritative for one match
 * and viewer. A separate display window selects from it, never appends to it.
 * A new snapshot replaces the old one; revisions need not match across events.
 */
export function chronicleDeliveries(
  events: readonly PublicGameEvent[],
  context: readonly PublicGameEvent[] = events,
): Accepted | { diagnostic: ChronicleDeliveryDiagnostic } {
  const accepted = new Map<MatchEventId, PublicGameEvent>();
  const fail = (
    code: ChronicleDeliveryDiagnostic["code"],
    event: PublicGameEvent,
  ) => ({ diagnostic: { code, ...publicEventIdentity(event) } });
  let last: PublicGameEvent | undefined;
  for (const event of context) {
    const prior = accepted.get(event.eventId);
    if (prior) {
      if (!samePublicEvent(prior, event))
        return fail("ambiguous_history", event);
      const receipt = reconcile(prior, event);
      if (!receipt) return fail("conflicting_delivery", event);
      accepted.set(event.eventId, receipt);
    } else {
      if (
        last &&
        (last.eventId > event.eventId ||
          publicEventIdentity(last).historyRevision >
            publicEventIdentity(event).historyRevision)
      )
        return fail("ambiguous_history", event);
      accepted.set(event.eventId, event);
      last = event;
    }
  }
  if (events === context) {
    const history = [...accepted.values()];
    return { events: history, context: history };
  }
  const visible = new Set<MatchEventId>();
  for (const event of events) {
    const prior = accepted.get(event.eventId);
    if (!prior || !samePublicEvent(prior, event))
      return fail("outside_history", event);
    const receipt = reconcile(prior, event);
    if (!receipt) return fail("conflicting_delivery", event);
    accepted.set(event.eventId, receipt);
    visible.add(event.eventId);
  }
  const history = [...accepted.values()];
  return {
    events: history.filter((event) => visible.has(event.eventId)),
    context: history,
  };
}
