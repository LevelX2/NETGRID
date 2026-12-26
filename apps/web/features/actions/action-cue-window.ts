import {
  publicEventIdentity,
  samePublicEvent,
  type PublicEventIdentity,
  type PublicGameEvent,
} from "@netgrid/shared";
import { chronicleDeliveries } from "../chronicle/model/chronicle-deliveries";

/** The transport has already selected one match and viewer. A received
 * snapshot is the baseline on join, never an invitation to replay history. */
export function actionCueWindow(
  input: readonly PublicGameEvent[],
  previous: PublicEventIdentity | null | undefined,
) {
  const delivery = chronicleDeliveries(input);
  if (delivery.diagnostic)
    return { diagnostic: delivery.diagnostic, latest: previous };
  const { events } = delivery;
  const last = events.at(-1);
  const latest = last ? publicEventIdentity(last) : null;
  let start = 0;
  let replaced = false;
  if (previous === undefined) start = events.length;
  else if (previous) {
    const index = events.findIndex((event) => samePublicEvent(event, previous));
    if (index >= 0) start = index + 1;
    else {
      // The former tip is gone. A pure rollback or a missing tail anchor
      // does not replay the prefix. Only newly recorded revisions qualify.
      replaced = true;
      const successor = events.findIndex(
        (event) =>
          publicEventIdentity(event).historyRevision > previous.historyRevision,
      );
      start = successor < 0 ? events.length : successor;
    }
  }
  return {
    events,
    latest,
    replaced,
    newEvents: events.slice(start),
    lastPresentedEventId: start > 0 ? events[start - 1]!.eventId : null,
  };
}

/** Pending confirmations may have slid out of the 80-event tail. An
 * identity still in range has to belong to the accepted history. */
export function pendingInHistory<
  T extends Pick<PublicGameEvent, "eventId" | "historyRevision">,
>(pending: T[], events: readonly PublicGameEvent[]): T[] {
  const first = events[0];
  return pending.filter(
    (item) =>
      first &&
      (item.eventId < first.eventId ||
        events.some((event) => samePublicEvent(event, item))),
  );
}
