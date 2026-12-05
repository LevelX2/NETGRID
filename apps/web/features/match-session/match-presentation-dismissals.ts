import {
  isMatchEventId,
  type MatchEventId,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import type { AccessPresentationId } from "../../app/access-reveal-ui";

type EventDismissal = { eventId: MatchEventId; stateHashAfter: string };
type AccessDismissal =
  | EventDismissal
  | { eventId: Exclude<AccessPresentationId, MatchEventId> };

type PresentationDismissals = {
  access: AccessDismissal[];
  expose: EventDismissal | null;
  successfulRun: EventDismissal | null;
};

export const EMPTY_PRESENTATION_DISMISSALS: PresentationDismissals = {
  access: [],
  expose: null,
  successfulRun: null,
};

export class MatchPresentationStorageError extends Error {
  readonly owner = "match-presentation-dismissals";
  readonly code: string;

  constructor(
    readonly operation: "load" | "save",
    cause: unknown,
  ) {
    const code = `match_presentation_dismissals_${operation}_failed`;
    super(code, { cause });
    this.code = code;
  }
}

/** Local presentation acknowledgements; contains no cards or session credentials. */
export class MatchPresentationDismissals {
  private readonly key: string;
  private readonly listeners = new Set<() => void>();
  private state: PresentationDismissals;

  constructor(
    binding: { matchId: string; side: Side },
    private readonly storage: () => Pick<Storage, "getItem" | "setItem">,
  ) {
    this.key = `netgrid.matchPresentationDismissals.${encodeURIComponent(binding.matchId)}.${binding.side}`;
    try {
      const raw = storage().getItem(this.key);
      if (raw === null) this.state = EMPTY_PRESENTATION_DISMISSALS;
      else {
        const parsed: unknown = JSON.parse(raw);
        if (!isPresentationDismissals(parsed))
          throw new Error("match_presentation_dismissals_invalid");
        this.state = parsed;
      }
    } catch (cause) {
      throw new MatchPresentationStorageError("load", cause);
    }
  }

  readonly getSnapshot = (): PresentationDismissals => this.state;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  dismissAccess(
    eventId: AccessPresentationId,
    events: PublicGameEvent[],
  ): void {
    const dismissal =
      typeof eventId === "number"
        ? eventDismissal(eventId, events)
        : { eventId };
    this.save({
      ...this.state,
      access: [
        ...this.state.access.filter((item) => item.eventId !== eventId),
        dismissal,
      ].slice(-30),
    });
  }

  dismissExpose(eventId: MatchEventId, events: PublicGameEvent[]): void {
    this.save({ ...this.state, expose: eventDismissal(eventId, events) });
  }

  dismissSuccessfulRun(eventId: MatchEventId, events: PublicGameEvent[]): void {
    this.save({
      ...this.state,
      successfulRun: eventDismissal(eventId, events),
    });
  }

  private save(state: PresentationDismissals): void {
    try {
      this.storage().setItem(this.key, JSON.stringify(state));
    } catch (cause) {
      throw new MatchPresentationStorageError("save", cause);
    }
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}

export function presentationDismissalsForEvents(
  state: PresentationDismissals,
  events: PublicGameEvent[],
) {
  const isCurrent = (dismissal: AccessDismissal): boolean => {
    if (!("stateHashAfter" in dismissal)) return true;
    const event = events.find((item) => item.eventId === dismissal.eventId);
    // Older acknowledgements can lie outside the current public history tail.
    // A reused event number after Undo belongs to its new state hash instead.
    return !event || event.stateHashAfter === dismissal.stateHashAfter;
  };
  return {
    dismissedAccessEventIds: state.access
      .filter(isCurrent)
      .map((item) => item.eventId),
    dismissedExposeReviewEventId:
      state.expose && isCurrent(state.expose) ? state.expose.eventId : null,
    dismissedSuccessfulRunOutcomeEventId:
      state.successfulRun && isCurrent(state.successfulRun)
        ? state.successfulRun.eventId
        : null,
  };
}

function eventDismissal(
  eventId: MatchEventId,
  events: PublicGameEvent[],
): EventDismissal {
  const event = events.find((item) => item.eventId === eventId);
  if (!event)
    throw new Error("match_presentation_dismissal_public_event_missing");
  return { eventId, stateHashAfter: event.stateHashAfter };
}

function isEventDismissal(value: unknown): value is EventDismissal {
  return (
    typeof value === "object" &&
    value !== null &&
    "eventId" in value &&
    isMatchEventId(value.eventId) &&
    "stateHashAfter" in value &&
    typeof value.stateHashAfter === "string" &&
    value.stateHashAfter.length > 0
  );
}

function isAccessDismissal(value: unknown): value is AccessDismissal {
  return (
    isEventDismissal(value) ||
    (typeof value === "object" &&
      value !== null &&
      "eventId" in value &&
      typeof value.eventId === "string" &&
      /^(current-access|gypsy-rd-reveal):\d+:.+$/.test(value.eventId))
  );
}

function isPresentationDismissals(
  value: unknown,
): value is PresentationDismissals {
  return (
    typeof value === "object" &&
    value !== null &&
    "access" in value &&
    Array.isArray(value.access) &&
    value.access.length <= 30 &&
    value.access.every(isAccessDismissal) &&
    "expose" in value &&
    (value.expose === null || isEventDismissal(value.expose)) &&
    "successfulRun" in value &&
    (value.successfulRun === null || isEventDismissal(value.successfulRun))
  );
}
