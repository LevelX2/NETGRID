import { projectRunnerDamageLosses, isForcedGripRevealEffect, projectPrivateForcedGripReveals, redactPublicEventForSide } from "@netgrid/engine";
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

export type ConnectionGripReceipt = Parameters<typeof projectPrivateForcedGripReveals>[0] &
  Pick<GameEvent, "stateHashAfter" | "historyRevision">;

export function hasForcedGripReveal(event: PublicGameEvent): boolean {
  return event.publicPayload.resolvedEffects?.some(isForcedGripRevealEffect) === true;
}

function hasDamageLoss(event: PublicGameEvent): boolean {
  const payload = event.publicPayload;
  return payload.damageResolved === true && (
    (typeof payload.damageAmount === "number" && payload.damageAmount > 0) ||
    (typeof payload.cardsTrashed === "number" && payload.cardsTrashed > 0) ||
    payload.runEndDamagePosition !== undefined
  );
}

export function needsGripReceipt(event: PublicGameEvent): boolean {
  return hasDamageLoss(event) || hasForcedGripReveal(event);
}

/** Join recipient-only data by event identity without changing public history. */
export function projectStoredGripReceipts(
  state: GameState,
  record: ServerEventRecord,
  side: Side,
  projected: PublicGameEvent,
  connectionReceipts?: ReadonlyMap<MatchEventId, ConnectionGripReceipt>,
  audience: "player" | "replay" = "player",
): PublicGameEvent {
  const reveal = hasForcedGripReveal(projected);
  const damage = audience === "player" && side === "runner" && hasDamageLoss(projected);
  if (!reveal && !damage) return projected;
  let native: ConnectionGripReceipt | undefined;
  if (connectionReceipts) {
    native = connectionReceipts.get(record.eventId);
    if (native?.historyRevision !== projected.historyRevision) return projected;
  } else {
    const journal = state.eventLog;
    const first = journal[0];
    native = first && journal[record.eventId - first.eventId];
  }
  if (!native || native.eventId !== record.eventId || native.stateHashAfter !== record.stateHashAfter) return projected;
  const visible = reveal ? projectPrivateForcedGripReveals(native, side, projected) : projected;
  return damage ? projectRunnerDamageLosses(native, visible) : visible;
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
    return nativeState
      ? projectStoredGripReceipts(nativeState, event, perspective, projected, undefined, "replay")
      : projected;
  });
}
