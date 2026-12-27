import {
  advanceChronicleTurnContext,
  initialChronicleTurnCursor,
  type ChronicleTurnContext,
  type ChronicleTurnCursor,
  type PublicGameEvent,
  type Side,
  type MatchEventId,
} from "@netgrid/shared";
import { positiveIntegerValue, sideValue } from "./payload";

function connected(previous: PublicGameEvent, event: PublicGameEvent) {
  return (
    previous.eventId + 1 === event.eventId &&
    previous.stateVersionAfter === event.stateVersionBefore
  );
}

/** Turn-start effects live on the closing event. A following window can
 * supply their navigation key only across an uninterrupted delivery. */
export function turnStartSuccessor(
  windows: readonly PublicGameEvent[][],
  index: number,
  turns: ReturnType<typeof windowTurns>,
) {
  const end = windows[index]!.at(-1);
  const next = windows[index + 1];
  if (!end?.publicPayload.nextTurnSide || !next) return;
  if (!connected(end, next[0]!)) return "gap";
  for (const event of next) {
    const turn = turns[event.eventId];
    if (turn?.turnSide) {
      return turn.turnSide === end.publicPayload.nextTurnSide
        ? turn.turnNumber
        : "gap";
    }
  }
}

export function windowTurns(events: readonly PublicGameEvent[]) {
  const turns: Partial<Record<MatchEventId, Partial<ChronicleTurnContext>>> =
    {};
  let knownSide: Side | undefined;
  let cursor: ChronicleTurnCursor | undefined;
  let start = 0;
  for (const [index, event] of events.entries()) {
    const previous = events[index - 1];
    if (previous && !connected(previous, event)) {
      cursor = undefined;
      knownSide = undefined;
      start = index;
    }
    const payload = event.publicPayload;
    if (event.type === "game_created" || payload.actionType === "game_created")
      cursor = initialChronicleTurnCursor();
    const turnNumber = positiveIntegerValue(payload.chronicleTurnNumber);
    const activeSide = sideValue(payload.chronicleTurnSide);
    if (turnNumber && activeSide) {
      cursor = { turnNumber, activeSide };
      for (let i = start; i < index; i++) {
        const earlier = events[i]!;
        const { context } = advanceChronicleTurnContext(cursor, earlier);
        if (context) turns[earlier.eventId] = context;
      }
    }
    if (cursor) {
      const next = advanceChronicleTurnContext(cursor, event);
      cursor = next.cursor;
      if (next.context) turns[event.eventId] = next.context;
    } else {
      // A clipped window may start with the next choice of an ongoing turn.
      // An opening on the closing event still belongs to the following turn.
      const order = payload.turnStartOrderOpened;
      if (!knownSide && !payload.nextTurnSide && order && order.stateVersion === event.stateVersionAfter)
        knownSide = order.side;
      if (knownSide && payload.actor)
        turns[event.eventId] = { turnSide: knownSide };
      if (payload.nextTurnSide) knownSide = payload.nextTurnSide;
    }
    if (cursor || payload.nextTurnSide) start = index + 1;
  }
  return turns;
}

/** Partition the accepted events before any display-only folding removes IDs.
 * A new revision may legitimately continue an older prefix after undo. */
export function chronicleTurnWindows(
  events: readonly PublicGameEvent[],
  turns = windowTurns(events),
) {
  const windows: PublicGameEvent[][] = [];
  let previous: PublicGameEvent | undefined;
  let anchor: { number: number; side: "runner" | "corp" } | undefined;
  for (const event of events) {
    const { turnNumber: number, turnSide: side } = turns[event.eventId] ?? {};
    if (
      !previous ||
      !connected(previous, event) ||
      previous.publicPayload.nextTurnSide ||
      (anchor &&
        number &&
        side &&
        (anchor.number !== number || anchor.side !== side))
    ) {
      windows.push([]);
      anchor = undefined;
    }
    if (number && side) anchor = { number, side };
    windows[windows.length - 1]!.push(event);
    previous = event;
  }
  return windows;
}
