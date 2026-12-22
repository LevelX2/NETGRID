import type { ApiChronicleDeltaMessage, ApiSidePayload } from "./api-contracts";
import type { PublicGameEvent } from "./events";
import type { MatchEventId, StateHash } from "./identifiers";

export const SIDE_PAYLOAD_EVENT_TAIL_LIMIT = 80;

/** Names the last event a spectator holds. After an undo an id can return, but
 * not together with the state hash it had before. */
export function spectatorEventCursor(
  event: Pick<PublicGameEvent, "eventId" | "stateHashAfter"> | undefined,
): string {
  return event ? `${event.eventId}.${event.stateHashAfter}` : "";
}

export type MatchChronicleCursor = Pick<
  ApiSidePayload,
  "matchId" | "side" | "matchVersion"
> & {
  stateVersion: number;
  eventId: MatchEventId;
  stateHash: StateHash;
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
    eventId: last.eventId,
    stateHash: last.stateHashAfter,
    count: publicEvents.length,
  };
}

function followsCursor(
  previous: MatchChronicleCursor,
  payload: ApiChronicleDeltaMessage["payload"],
  {
    previousEventId,
    previousStateHash,
    previousEventCount,
    event,
  }: ApiChronicleDeltaMessage["chronicle"],
): boolean {
  return (
    payload.matchId === previous.matchId &&
    payload.side === previous.side &&
    payload.matchVersion === previous.matchVersion + 1 &&
    previousEventId === previous.eventId &&
    previousStateHash === previous.stateHash &&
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
    previousStateHash: anchor.stateHashAfter,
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
