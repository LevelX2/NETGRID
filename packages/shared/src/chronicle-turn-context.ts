import type { MatchEventId } from "./identifiers";
import type { PublicGameEvent } from "./events";
import type { Side } from "./game-types";

export type ChronicleTurnContext = { turnNumber: number; turnSide: Side };
export type ChronicleTurnCursor = { activeSide: Side; turnNumber: number };

export function initialChronicleTurnCursor(): ChronicleTurnCursor {
  return { activeSide: "corp", turnNumber: 1 };
}

/** The action still belongs to the old turn. Only its marked start effects cross the boundary. */
export function advanceChronicleTurnContext(
  previous: ChronicleTurnCursor,
  event: PublicGameEvent,
): { cursor: ChronicleTurnCursor; context?: ChronicleTurnContext } {
  const { actor, nextTurnSide } = event.publicPayload;
  const { activeSide, turnNumber } = previous;
  return {
    cursor: nextTurnSide
      ? { activeSide: nextTurnSide, turnNumber: turnNumber + 1 }
      : previous,
    ...(actor === "corp" || actor === "runner"
      ? { context: { turnNumber, turnSide: activeSide } }
      : {}),
  };
}

export function chronicleTurnContextByEventId(
  events: readonly PublicGameEvent[],
  initial = initialChronicleTurnCursor(),
): Record<MatchEventId, ChronicleTurnContext> {
  const result: Record<MatchEventId, ChronicleTurnContext> = {};
  let cursor = initial;
  for (const event of events) {
    const next = advanceChronicleTurnContext(cursor, event);
    cursor = next.cursor;
    if (next.context) result[event.eventId] = next.context;
  }
  return result;
}
