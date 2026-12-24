import type { ApiChronicleDeltaMessage, ApiSidePayload } from "./api-contracts";
import type { PublicGameEvent } from "./events";
import type { MatchEventId } from "./identifiers";

export const SIDE_PAYLOAD_EVENT_TAIL_LIMIT = 80;

/** An undo frees event numbers for a new history. The revision under which the
 * server recorded an event tells both apart without a hash over hidden cards. */
export type PublicEventIdentity = Pick<PublicGameEvent, "eventId"> & {
  historyRevision: number;
};

export function publicEventIdentity(
  event: Pick<PublicGameEvent, "eventId" | "historyRevision">,
): PublicEventIdentity {
  return {
    eventId: event.eventId,
    historyRevision: event.historyRevision ?? 0,
  };
}

export function samePublicEvent(
  left: Pick<PublicGameEvent, "eventId" | "historyRevision">,
  right: Pick<PublicGameEvent, "eventId" | "historyRevision">,
): boolean {
  return (
    left.eventId === right.eventId &&
    (left.historyRevision ?? 0) === (right.historyRevision ?? 0)
  );
}

/** The current revision restarts the view after an undo that ends on an
 * already known event. */
export function spectatorEventCursor(
  historyRevision: number,
  event: Pick<PublicGameEvent, "eventId" | "historyRevision"> | undefined,
): string {
  return event
    ? `${historyRevision}.${event.eventId}.${event.historyRevision ?? 0}`
    : "";
}

export type MatchChronicleCursor = Pick<
  ApiSidePayload,
  "matchId" | "side" | "matchVersion"
> & {
  stateVersion: number;
  eventId: MatchEventId;
  historyRevision: number;
  count: number;
};

export function matchChronicleCursor(
  payload: ApiSidePayload,
): MatchChronicleCursor | undefined {
  const { publicEvents, stateVersion } = payload.playerView;
  const last = publicEvents.at(-1);
  if (!last || last.stateVersionAfter !== stateVersion) return undefined;
  return {
    matchId: payload.matchId,
    side: payload.side,
    matchVersion: payload.matchVersion,
    stateVersion,
    ...publicEventIdentity(last),
    count: publicEvents.length,
  };
}

function followsCursor(
  previous: MatchChronicleCursor,
  payload: ApiChronicleDeltaMessage["payload"],
  {
    previousEventId,
    previousHistoryRevision,
    previousEventCount,
    event,
  }: ApiChronicleDeltaMessage["chronicle"],
): boolean {
  return (
    payload.matchId === previous.matchId &&
    payload.side === previous.side &&
    payload.matchVersion === previous.matchVersion + 1 &&
    previousEventId === previous.eventId &&
    previousHistoryRevision === previous.historyRevision &&
    previousEventCount === previous.count &&
    event.eventId === previousEventId + 1 &&
    event.stateVersionBefore === previous.stateVersion &&
    event.stateVersionAfter === previous.stateVersion + 1 &&
    event.stateVersionAfter === payload.playerView.stateVersion
  );
}

export function buildMatchChronicleDelta(
  previous: MatchChronicleCursor,
  payload: ApiSidePayload,
): ApiChronicleDeltaMessage | undefined {
  const { publicEvents, ...playerView } = payload.playerView;
  const anchor = publicEvents.at(-2);
  const event = publicEvents.at(-1);
  if (
    !anchor ||
    !event ||
    publicEvents.length !==
      Math.min(previous.count + 1, SIDE_PAYLOAD_EVENT_TAIL_LIMIT)
  )
    return undefined;
  const chronicle = {
    previousEventId: anchor.eventId,
    previousHistoryRevision: anchor.historyRevision ?? 0,
    previousEventCount: previous.count,
    event,
  };
  if (!followsCursor(previous, payload, chronicle)) return undefined;
  return {
    type: "state_update_delta",
    payload: { ...payload, playerView },
    chronicle,
  };
}

export function applyMatchChronicleDelta(
  previous: ApiSidePayload,
  { payload, chronicle }: ApiChronicleDeltaMessage,
): ApiSidePayload | undefined {
  const cursor = matchChronicleCursor(previous);
  if (!cursor || !followsCursor(cursor, payload, chronicle)) return undefined;
  const publicEvents = previous.playerView.publicEvents.slice(
    1 - SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
  );
  publicEvents.push(chronicle.event);
  return { ...payload, playerView: { ...payload.playerView, publicEvents } };
}
