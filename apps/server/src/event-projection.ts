import { redactPublicEventForSide } from "@netgrid/engine";
import type { GameEvent, MatchEventId, PublicGameEvent, Side } from "@netgrid/shared";

export type EngineEvent = GameEvent;

export type ReplayPerspective = Side | "local_analysis";

export type ServerEventRecord = {
  eventId: MatchEventId;
  matchId: string;
  stateVersionBefore: number;
  stateVersionAfter: number;
  stateHashAfter: string;
  publicPayload: PublicGameEvent;
  privatePayloadLocalOnly: boolean;
  hiddenInfoBarrier: boolean;
};

export function projectEngineEventToServerRecord(
  matchId: string,
  event: EngineEvent,
  hiddenInfoBarrier: boolean,
  historyRevision: number,
): ServerEventRecord {
  return {
    eventId: event.eventId,
    matchId,
    stateVersionBefore: event.stateVersionBefore,
    stateVersionAfter: event.stateVersionAfter,
    stateHashAfter: event.stateHashAfter,
    publicPayload: {
      ...projectEngineEventToPublicEvent(event),
      historyRevision,
    },
    privatePayloadLocalOnly: Boolean(event.privatePayload),
    hiddenInfoBarrier,
  };
}

/** The state hash stays in the record: as a checksum over the seed and every
 * hidden card it would let a client test guesses about them. */
export function projectEngineEventToPublicEvent(
  event: EngineEvent,
): PublicGameEvent {
  return {
    eventId: event.eventId,
    type: event.type,
    stateVersionBefore: event.stateVersionBefore,
    stateVersionAfter: event.stateVersionAfter,
    ...(Number.isSafeInteger(event.turnSerial) && (event.turnSerial ?? -1) >= 0
      ? { turnSerial: event.turnSerial }
      : {}),
    ...(event.visibilityClass
      ? { visibilityClass: event.visibilityClass }
      : {}),
    publicPayload: event.publicPayload,
  };
}

export function projectReplayEventsForPerspective(
  events: ServerEventRecord[],
  perspective: ReplayPerspective,
): PublicGameEvent[] {
  if (perspective === "local_analysis")
    return events.map((event) => event.publicPayload);
  return events.map((event) =>
    redactPublicEventForSide(event.publicPayload, perspective),
  );
}
