import { isForcedGripRevealEffect, projectPrivateForcedGripReveals, redactPublicEventForSide } from "@netgrid/engine";
import type { GameEvent, GameState, MatchEventId, PublicGameEvent, Side } from "@netgrid/shared";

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

export type ConnectionGripReveal = Parameters<typeof projectPrivateForcedGripReveals>[0] &
  Pick<GameEvent, "stateHashAfter" | "historyRevision">;

export function hasForcedGripReveal(event: PublicGameEvent): boolean {
  return event.publicPayload.resolvedEffects?.some(isForcedGripRevealEffect) === true;
}

/** The server's bounded public history stays public. Only a matching rare
 * forced-reveal event reads its event-local native receipt from the journal;
 * no per-update history traversal or hidden state copied into the record. */
export function projectStoredForcedGripReveal(
  state: GameState,
  record: ServerEventRecord,
  side: Side,
  projected: PublicGameEvent,
  connectionReveals?: ReadonlyMap<MatchEventId, ConnectionGripReveal>,
): PublicGameEvent {
  if (!hasForcedGripReveal(projected)) return projected;
  let native: ConnectionGripReveal | undefined;
  if (connectionReveals) {
    native = connectionReveals.get(record.eventId);
    if (native?.historyRevision !== projected.historyRevision) return projected;
  } else {
    const journal = state.eventLog;
    const first = journal[0];
    native = first && journal[record.eventId - first.eventId];
  }
  if (!native || native.eventId !== record.eventId || native.stateHashAfter !== record.stateHashAfter) return projected;
  return projectPrivateForcedGripReveals(native, side, projected);
}

export function projectReplayEventsForPerspective(
  events: ServerEventRecord[],
  perspective: ReplayPerspective,
  nativeState?: GameState,
): PublicGameEvent[] {
  if (perspective === "local_analysis")
    return events.map((event) => event.publicPayload);
  return events.map(event => {
    const projected = redactPublicEventForSide(event.publicPayload, perspective);
    return nativeState ? projectStoredForcedGripReveal(nativeState, event, perspective, projected) : projected;
  });
}
