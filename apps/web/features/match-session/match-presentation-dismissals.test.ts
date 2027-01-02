import { describe, expect, it, vi } from "vitest";
import type {
  ApiSidePayload,
  OfferedLegalAction,
  PublicEventIdentity,
  PublicGameEvent,
  Side,
} from "@netgrid/shared";
import {
  latestRetainableAccessRevealEvent,
  retainedAccessRevealEvent,
  retainedExposeReviewEvent,
} from "../../app/action-board-ui";
import { appendPendingAccessPresentationEvents } from "../../app/access-presentation-queue";
import type { PendingAccessContinuation } from "../../app/access-reveal-ui";
import { advanceAccessContinuation } from "../actions/useAccessContinuation";
import { latestSuccessfulRunOutcomePresentation } from "../../app/successful-run-outcome-presentation";
import {
  accessPresentationIdentity,
  MatchPresentationDismissals,
  MatchPresentationStorageError,
  presentationDismissalsForEvents,
} from "./match-presentation-dismissals";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, value);
    }),
  };
}

function open(
  storage: ReturnType<typeof memoryStorage>,
  matchId = "interrupted-match",
  side: Side = "runner",
) {
  return new MatchPresentationDismissals({ matchId, side }, () => storage);
}

function event(
  eventId: number,
  actionType: string,
  payload: Record<string, unknown> = {},
): PublicGameEvent & PublicEventIdentity {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: eventId - 1,
    stateVersionAfter: eventId,
    historyRevision: 0,
    publicPayload: { actionType, actor: "runner", ...payload },
  };
}

function accessFacts(events: readonly PublicGameEvent[]) {
  return events.map(({ eventId, historyRevision, publicPayload }) => ({
    eventId, historyRevision, cardDefinitionId: publicPayload.cardDefinitionId,
    actionType: publicPayload.actionType,
  }));
}
function eventBinding(event: PublicGameEvent) {
  return { eventId: event.eventId, historyRevision: event.historyRevision };
}

const access = event(10, "access_card", {
  cardDefinitionId: 552,
  title: "Setup!",
});
const expose = event(11, "use_card_ability", {
  publicRevealKind: "expose",
  publicRevealDefinitionId: 552,
});
const successfulRun = event(12, "continue_run", {
  sourceDefinitionId: 330,
  sourceTitle: "Weather-to-Finance Pipe",
  serverId: "hq",
  accessReplacement: "corp_lose_credits",
  creditLoss: 2,
  runSuccessful: true,
  accessSkipped: true,
});
const events = [access, expose, successfulRun];

describe("multiaccess continuation", () => {
  const resolved = event(11, "decline_trash");
  const next = event(12, "access_card", access.publicPayload);
  const offer: OfferedLegalAction = {
    actionId: 1,
    type: "access_card",
    label: "Nächste Karte",
    side: "runner",
    source: "game_rule",
    timingPoint: "access.resolve_card",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: resolved.stateVersionAfter,
  };

  function start() {
    const storage = memoryStorage();
    const session = { matchId: "interrupted-match", side: "runner" as const };
    const submitAction = vi.fn(() => true);
    const pending: { current: PendingAccessContinuation | null } = {
      current: {
        access: accessPresentationIdentity(access.eventId, [access]),
        breachId: "breach",
        fromStateVersion: access.stateVersionAfter,
        nextAccessSubmitted: false,
      },
    };
    function update(publicEvents: PublicGameEvent[], breachId = "breach") {
      const last = publicEvents.at(-1)!;
      const payload = {
        ...session,
        playerView: {
          publicEvents,
          stateVersion: last.stateVersionAfter,
          run: { breach: { breachId } },
          legalActions:
            last.publicPayload.actionType === "decline_trash" ? [offer] : [],
        },
      } as ApiSidePayload;
      advanceAccessContinuation({
        session,
        payload,
        connection: "online",
        actionPending: false,
        pendingAccessContinuationRef: pending,
        latestEventId: latestRetainableAccessRevealEvent(publicEvents)?.eventId,
        dismissAccessPresentation: (identity) =>
          open(storage).dismissAccess(identity),
        submitAction,
      });
    }
    return { storage, pending, submitAction, update };
  }

  it("acknowledges only the original access when the next history omits it", () => {
    const { storage, pending, submitAction, update } = start();
    update([access, resolved]);
    update([access, resolved]);
    expect(submitAction).toHaveBeenCalledOnce();
    expect(submitAction).toHaveBeenCalledWith(expect.objectContaining({
      actionId: offer.actionId, type: offer.type, side: offer.side, expiresAtStateVersion: offer.expiresAtStateVersion,
    }));
    expect(storage.setItem).not.toHaveBeenCalled();

    update([next]);
    update([next]);
    expect(pending.current).toBeNull();
    expect(storage.setItem).toHaveBeenCalledOnce();
    const saved = open(storage).getSnapshot();
    expect(saved.access).toEqual([
      { eventId: access.eventId, historyRevision: 0 },
    ]);
    const { dismissedAccessEventIds } = presentationDismissalsForEvents(saved, [
      next,
    ]);
    expect(
      accessFacts(appendPendingAccessPresentationEvents(
        [],
        [next],
        dismissedAccessEventIds,
      )),
    ).toEqual(accessFacts([next]));
  });

  it("cancels the old continuation if Undo has reused its event number", () => {
    const { storage, pending, submitAction, update } = start();
    const replacement = { ...access, historyRevision: 1 };
    update([replacement, resolved]);
    expect(pending.current).toBeNull();
    update([replacement, next]);
    expect(submitAction).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it.each([resolved, next])(
    "cancels the continuation on $type from a later breach",
    (arrival) => {
      const { storage, pending, submitAction, update } = start();
      update([arrival], "another-breach");
      expect(pending.current).toBeNull();
      update([next], "another-breach");
      expect(submitAction).not.toHaveBeenCalled();
      expect(storage.setItem).not.toHaveBeenCalled();
    },
  );
});

describe("presentation acknowledgements after game recovery", () => {
  it("restores confirmed access and reveal windows before deriving the resumed presentation", () => {
    const storage = memoryStorage();
    const original = open(storage);
    expect(retainedAccessRevealEvent([access], null)).toMatchObject(eventBinding(access));
    expect(retainedExposeReviewEvent(events, null)).toMatchObject(eventBinding(expose));
    original.dismissAccess(access);
    original.dismissExpose(expose.eventId, events);
    original.dismissSuccessfulRun(successfulRun.eventId, events);

    const resumed = presentationDismissalsForEvents(
      open(storage).getSnapshot(),
      events,
    );
    expect(
      retainedAccessRevealEvent(
        [access],
        resumed.dismissedAccessEventIds.at(-1) ?? null,
      ),
    ).toBeNull();
    expect(
      retainedExposeReviewEvent(events, resumed.dismissedExposeReviewEventId),
    ).toBeNull();
    expect(
      latestSuccessfulRunOutcomePresentation(
        events,
        resumed.dismissedSuccessfulRunOutcomeEventId,
      ),
    ).toBeNull();
    expect(
      appendPendingAccessPresentationEvents(
        [],
        [access],
        resumed.dismissedAccessEventIds,
      ),
    ).toEqual([]);
  });

  it("keeps unconfirmed and newly arriving windows available", () => {
    const storage = memoryStorage();
    open(storage).dismissAccess(access);
    const nextAccess = event(13, "access_card", { ...access.publicPayload });
    const resumed = presentationDismissalsForEvents(
      open(storage).getSnapshot(),
      [...events, nextAccess],
    );
    expect(
      retainedExposeReviewEvent(events, resumed.dismissedExposeReviewEventId),
    ).toMatchObject(eventBinding(expose));
    expect(
      latestSuccessfulRunOutcomePresentation(
        events,
        resumed.dismissedSuccessfulRunOutcomeEventId,
      )?.eventId,
    ).toBe(12);
    expect(
      retainedAccessRevealEvent(
        [access, nextAccess],
        resumed.dismissedAccessEventIds.at(-1) ?? null,
      ),
    ).toMatchObject(eventBinding(nextAccess));
    expect(
      accessFacts(appendPendingAccessPresentationEvents(
        [],
        [access, nextAccess],
        resumed.dismissedAccessEventIds,
      )),
    ).toEqual(accessFacts([nextAccess]));
  });

  it("does not write an empty acknowledgement when initially loading or reopening a game", () => {
    const storage = memoryStorage();
    open(storage);
    expect(storage.setItem).not.toHaveBeenCalled();
    open(storage).dismissAccess(access);
    storage.setItem.mockClear();
    expect(open(storage).getSnapshot().access).toHaveLength(1);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("isolates games and player sides while preserving each game's confirmations on return", () => {
    const storage = memoryStorage();
    open(storage).dismissAccess(access);
    expect(open(storage, "another-match").getSnapshot().access).toEqual([]);
    expect(
      open(storage, "interrupted-match", "corp").getSnapshot().access,
    ).toEqual([]);
    expect(open(storage).getSnapshot().access).toHaveLength(1);
  });

  it("does not suppress a new event reusing a confirmed event number after Undo", () => {
    const storage = memoryStorage();
    const original = open(storage);
    original.dismissAccess(access);
    original.dismissExpose(expose.eventId, events);
    original.dismissSuccessfulRun(successfulRun.eventId, events);
    const changed = events.map((item) => ({
      ...item,
      historyRevision: 1,
    }));
    const resumed = presentationDismissalsForEvents(
      open(storage).getSnapshot(),
      changed,
    );
    expect(resumed).toEqual({
      dismissedCardRevealIds: [],
      dismissedAccessEventIds: [],
      dismissedExposeReviewEventId: null,
      dismissedSuccessfulRunOutcomeEventId: null,
    });
    const next = open(storage);
    next.dismissAccess(accessPresentationIdentity(access.eventId, changed));
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), changed)
        .dismissedAccessEventIds,
    ).toEqual([10]);
  });

  it("keeps confirmations when the server sends a shorter public history tail", () => {
    const storage = memoryStorage();
    open(storage).dismissAccess(access);
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), [
        successfulRun,
      ]).dismissedAccessEventIds,
    ).toEqual([10]);
  });

  it("can confirm a buffered access that has left the server history tail", () => {
    const storage = memoryStorage();
    open(storage).dismissAccess(
      accessPresentationIdentity(access.eventId, [successfulRun, access]),
    );
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), [
        successfulRun,
      ]).dismissedAccessEventIds,
    ).toEqual([10]);
  });

  it("preserves synthetic presentation identities without persisting game or credential payloads", () => {
    const storage = memoryStorage();
    const store = open(storage);
    store.dismissAccess(access);
    store.dismissAccess({ eventId: "current-access:20" });
    store.dismissAccess({ eventId: "gypsy-rd-reveal:21:choice-instance" });
    store.dismissExpose(expose.eventId, events);
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), events)
        .dismissedAccessEventIds,
    ).toEqual([
      access.eventId,
      "current-access:20",
      "gypsy-rd-reveal:21:choice-instance",
    ]);
    const saved = [...storage.data.values()].join();
    expect(saved).not.toMatch(
      /Setup|cardDefinitionId|publicPayload|sessionToken|reconnectToken/,
    );
  });

  it("keeps confirmed reveals through long runs but respects side and undo", () => {
    const storage = memoryStorage();
    const store = open(storage);
    const shown = event(1, "resolve_choice", { publicRevealDefinitionIds: "426,66" });
    store.dismissCardReveal(shown);
    for (let id = 2; id < 40; id++) store.dismissAccess(event(id, "access_card"));
    const resumed = open(storage).getSnapshot();
    expect(presentationDismissalsForEvents(resumed, [shown]).dismissedCardRevealIds).toEqual([1]);
    expect(presentationDismissalsForEvents(resumed, [{ ...shown, historyRevision: 1 }]).dismissedCardRevealIds).toEqual([]);
    expect(open(storage, "interrupted-match", "corp").getSnapshot().cardReveals).toBeUndefined();
    expect(JSON.stringify(resumed)).not.toContain("426");
  });

  it("bounds and deduplicates confirmations without merging separate copies of the same card", () => {
    const storage = memoryStorage();
    const store = open(storage);
    const many = Array.from({ length: 40 }, (_, index) =>
      event(index + 1, "access_card", access.publicPayload),
    );
    for (const item of many) store.dismissAccess(item);
    store.dismissAccess(many.at(-1)!);
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), many)
        .dismissedAccessEventIds,
    ).toEqual(many.slice(-30).map((item) => item.eventId));
  });

  it("publishes a confirmation only after it has been durably saved", () => {
    const storage = memoryStorage();
    const store = open(storage);
    const listener = vi.fn(() =>
      expect(open(storage).getSnapshot()).toEqual(store.getSnapshot()),
    );
    const unsubscribe = store.subscribe(listener);
    store.dismissAccess(access);
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    store.dismissExpose(expose.eventId, events);
    expect(listener).toHaveBeenCalledOnce();
  });

  it("fails visibly without dismissing or publishing when storage cannot save", () => {
    const storage = memoryStorage();
    const store = open(storage);
    const before = store.getSnapshot();
    const listener = vi.fn();
    store.subscribe(listener);
    storage.setItem.mockImplementation(() => {
      throw new Error("storage unavailable");
    });
    expect(() => store.dismissAccess(access)).toThrow(
      MatchPresentationStorageError,
    );
    expect(store.getSnapshot()).toBe(before);
    expect(listener).not.toHaveBeenCalled();
  });

  it.each([
    "{not-json",
    "{}",
    '{"access":[{"eventId":10}],"expose":null,"successfulRun":null}',
  ])(
    "diagnoses malformed persisted confirmations instead of substituting an empty state (%s)",
    (raw) => {
      const storage = memoryStorage();
      storage.getItem.mockReturnValue(raw);
      expect(() => open(storage)).toThrow(
        "match_presentation_dismissals_load_failed",
      );
      expect(storage.setItem).not.toHaveBeenCalled();
    },
  );

  it("diagnoses unavailable storage and missing public event identity", () => {
    const storage = memoryStorage();
    storage.getItem.mockImplementationOnce(() => {
      throw new Error("storage unavailable");
    });
    expect(() => open(storage)).toThrow(MatchPresentationStorageError);
    expect(() => accessPresentationIdentity(99, events)).toThrow(
      "match_presentation_dismissal_public_event_missing",
    );
    const invalid = { ...access, historyRevision: -1 };
    expect(() =>
      accessPresentationIdentity(invalid.eventId, [invalid]),
    ).toThrow("match_presentation_dismissal_public_event_invalid");
    expect(() => open(storage).dismissAccess(invalid)).toThrow(
      "match_presentation_dismissal_access_identity_invalid",
    );
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
