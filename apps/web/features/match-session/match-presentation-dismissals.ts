import {
  isMatchEventId,
  publicEventIdentity,
  samePublicEvent,
  type MatchEventId,
  type PublicEventIdentity,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import type {
  AccessPresentationId,
  AccessPresentationIdentity,
} from "../../app/access-reveal-ui";

type EventDismissal = PublicEventIdentity;

type PresentationDismissals = {
  access: AccessPresentationIdentity[];
  cardReveals?: EventDismissal[];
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
    this.key = `netgrid.matchPresentationDismissals.v2.${encodeURIComponent(binding.matchId)}.${binding.side}`;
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

  dismissAccess(identity: AccessPresentationIdentity): void {
    if (!isAccessDismissal(identity))
      throw new Error("match_presentation_dismissal_access_identity_invalid");
    // Project explicitly: a public event can structurally satisfy the identity.
    const dismissal =
      "historyRevision" in identity
        ? publicEventIdentity(identity)
        : { eventId: identity.eventId };
    this.save({
      ...this.state,
      access: [
        ...this.state.access.filter(
          (item) => item.eventId !== identity.eventId,
        ),
        dismissal,
      ].slice(-30),
    });
  }

  // A long run can evict ordinary accesses from the 30-entry queue.
  // Reveals stay confirmed for their exact event throughout the match.
  dismissCardReveal(identity: PublicEventIdentity): void {
    const dismissal = publicEventIdentity(identity);
    if (!isEventDismissal(dismissal))
      throw new Error("match_presentation_dismissal_reveal_identity_invalid");
    this.save({
      ...this.state,
      cardReveals: [
        ...(this.state.cardReveals ?? []).filter(item => item.eventId !== dismissal.eventId),
        dismissal,
      ],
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

export function presentationIdentityIsCurrent(
  identity: AccessPresentationIdentity,
  events: PublicGameEvent[],
): boolean {
  if (!("historyRevision" in identity)) return true;
  const event = events.find((item) => item.eventId === identity.eventId);
  // An older access can leave the public history tail. A reused number after
  // Undo belongs to a later history revision.
  return !event || samePublicEvent(event, identity);
}

export function presentationDismissalsForEvents(
  state: PresentationDismissals,
  events: PublicGameEvent[],
) {
  const isCurrent = (identity: AccessPresentationIdentity) =>
    presentationIdentityIsCurrent(identity, events);
  return {
    dismissedCardRevealIds: (state.cardReveals ?? [])
      .filter(isCurrent)
      .map((item) => item.eventId),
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

/** Bind the displayed access before the next update can replace its history. */
export function accessPresentationIdentity(
  eventId: AccessPresentationId,
  events: PublicGameEvent[],
): AccessPresentationIdentity {
  return typeof eventId === "number"
    ? eventDismissal(eventId, events)
    : { eventId };
}

function eventDismissal(
  eventId: MatchEventId,
  events: PublicGameEvent[],
): EventDismissal {
  const event = events.find((item) => item.eventId === eventId);
  if (!event)
    throw new Error("match_presentation_dismissal_public_event_missing");
  const identity = publicEventIdentity(event);
  if (!isEventDismissal(identity))
    throw new Error("match_presentation_dismissal_public_event_invalid");
  return identity;
}

function isEventDismissal(value: unknown): value is EventDismissal {
  return (
    typeof value === "object" &&
    value !== null &&
    "eventId" in value &&
    isMatchEventId(value.eventId) &&
    "historyRevision" in value &&
    Number.isSafeInteger(value.historyRevision) &&
    Number(value.historyRevision) >= 0
  );
}

function isAccessDismissal(
  value: unknown,
): value is AccessPresentationIdentity {
  return (
    isEventDismissal(value) ||
    (typeof value === "object" &&
      value !== null &&
      "eventId" in value &&
      typeof value.eventId === "string" &&
      /^(?:current-access:\d+|gypsy-rd-reveal:\d+:.+)$/.test(value.eventId))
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
    (!("cardReveals" in value) ||
      (Array.isArray(value.cardReveals) && value.cardReveals.every(isEventDismissal))) &&
    "expose" in value &&
    (value.expose === null || isEventDismissal(value.expose)) &&
    "successfulRun" in value &&
    (value.successfulRun === null || isEventDismissal(value.successfulRun))
  );
}
