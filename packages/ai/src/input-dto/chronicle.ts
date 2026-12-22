import { toPublicEventForSide } from "@netgrid/engine";
import {
  type AiPublicEvent,
  type GameState,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import { sanitizePublicGameEvent } from "./public-event";

const projectedAiHistories = new WeakMap<
  AiPublicEvent[],
  { side: Side; events: AiPublicEvent[] }
>();

type Chronicle = {
  lastEventId: PublicGameEvent["eventId"] | undefined;
  lastStateHash: string | undefined;
  projected: PublicGameEvent[];
  sanitized: AiPublicEvent[];
};

/** The caller releases a match on undo, replacement, or close. A new
 * process reconstructs the projection from the stored Engine journal. */
export class AiDecisionChronicle {
  readonly #matches = new Map<string, Partial<Record<Side, Chronicle>>>();

  project(state: GameState, side: Side): PublicGameEvent[] {
    const sides = this.#matches.get(state.matchId) ?? {};
    const previous = sides[side];
    const last = previous
      ? state.eventLog[previous.projected.length - 1]
      : undefined;
    const prefix =
      previous &&
      previous.projected.length <= state.eventLog.length &&
      previous.lastEventId === last?.eventId &&
      previous.lastStateHash === last?.stateHashAfter
        ? previous
        : undefined;
    if (prefix && prefix.projected.length === state.eventLog.length)
      return prefix.projected;

    const added = state.eventLog
      .slice(prefix?.projected.length ?? 0)
      .map((event) => toPublicEventForSide(event, side));
    const projected = (prefix?.projected ?? []).concat(added);
    const sanitized = (prefix?.sanitized ?? []).concat(
      added.map((event) =>
        freezeEventValue(sanitizePublicGameEvent(event, side)),
      ),
    );
    Object.freeze(projected);
    projectedAiHistories.set(projected, { side, events: sanitized });
    const head = state.eventLog.at(-1);
    sides[side] = {
      lastEventId: head?.eventId,
      lastStateHash: head?.stateHashAfter,
      projected,
      sanitized,
    };
    this.#matches.set(state.matchId, sides);
    return projected;
  }

  release(matchId: string): void {
    this.#matches.delete(matchId);
  }
}

function freezeEventValue<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    for (const child of Object.values(value)) freezeEventValue(child);
    Object.freeze(value);
  }
  return value;
}

export function sanitizeEventTail(
  publicEvents: readonly AiPublicEvent[],
  sanitizedPublicEvents: AiPublicEvent[],
  eventTail: readonly AiPublicEvent[],
  side: Side,
): AiPublicEvent[] {
  if (eventTail === publicEvents) return sanitizedPublicEvents;
  if (eventTail.length === 0) return [];
  const suffixStart = publicEvents.length - eventTail.length;
  if (
    suffixStart >= 0 &&
    eventTail.every(
      (event, index) => publicEvents[suffixStart + index] === event,
    )
  ) {
    return sanitizedPublicEvents.slice(suffixStart);
  }
  return eventTail.map((event) => sanitizePublicGameEvent(event, side));
}

export function sanitizeHistory(
  events: AiPublicEvent[],
  side: Side,
): AiPublicEvent[] {
  const cached = projectedAiHistories.get(events);
  if (cached && cached.side !== side)
    throw new Error("AI input chronicle actor side mismatch.");
  return cached
    ? cached.events.slice()
    : events.map((event) => sanitizePublicGameEvent(event, side));
}
