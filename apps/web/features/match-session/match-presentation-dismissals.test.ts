import { describe, expect, it, vi } from "vitest";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import {
  retainedAccessRevealEvent,
  retainedExposeReviewEvent,
} from "../../app/action-board-ui";
import { appendPendingAccessPresentationEvents } from "../../app/access-presentation-queue";
import { latestSuccessfulRunOutcomePresentation } from "../../app/successful-run-outcome-presentation";
import {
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
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: eventId - 1,
    stateVersionAfter: eventId,
    stateHashAfter: `hash:${eventId}`,
    publicPayload: { actionType, actor: "runner", ...payload },
  };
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

describe("presentation acknowledgements after game recovery", () => {
  it("restores confirmed access and reveal windows before deriving the resumed presentation", () => {
    const storage = memoryStorage();
    const original = open(storage);
    expect(retainedAccessRevealEvent([access], null)).toBe(access);
    expect(retainedExposeReviewEvent(events, null)).toBe(expose);
    original.dismissAccess(access.eventId, events);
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
    open(storage).dismissAccess(access.eventId, events);
    const nextAccess = event(13, "access_card", { ...access.publicPayload });
    const resumed = presentationDismissalsForEvents(
      open(storage).getSnapshot(),
      [...events, nextAccess],
    );
    expect(
      retainedExposeReviewEvent(events, resumed.dismissedExposeReviewEventId),
    ).toBe(expose);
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
    ).toBe(nextAccess);
    expect(
      appendPendingAccessPresentationEvents(
        [],
        [access, nextAccess],
        resumed.dismissedAccessEventIds,
      ),
    ).toEqual([nextAccess]);
  });

  it("does not write an empty acknowledgement when initially loading or reopening a game", () => {
    const storage = memoryStorage();
    open(storage);
    expect(storage.setItem).not.toHaveBeenCalled();
    open(storage).dismissAccess(access.eventId, events);
    storage.setItem.mockClear();
    expect(open(storage).getSnapshot().access).toHaveLength(1);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("isolates games and player sides while preserving each game's confirmations on return", () => {
    const storage = memoryStorage();
    open(storage).dismissAccess(access.eventId, events);
    expect(open(storage, "another-match").getSnapshot().access).toEqual([]);
    expect(
      open(storage, "interrupted-match", "corp").getSnapshot().access,
    ).toEqual([]);
    expect(open(storage).getSnapshot().access).toHaveLength(1);
  });

  it("does not suppress a new event reusing a confirmed event number after Undo", () => {
    const storage = memoryStorage();
    const original = open(storage);
    original.dismissAccess(access.eventId, events);
    original.dismissExpose(expose.eventId, events);
    original.dismissSuccessfulRun(successfulRun.eventId, events);
    const changed = events.map((item) => ({
      ...item,
      stateHashAfter: `new:${item.eventId}`,
    }));
    const resumed = presentationDismissalsForEvents(
      open(storage).getSnapshot(),
      changed,
    );
    expect(resumed).toEqual({
      dismissedAccessEventIds: [],
      dismissedExposeReviewEventId: null,
      dismissedSuccessfulRunOutcomeEventId: null,
    });
    const next = open(storage);
    next.dismissAccess(access.eventId, changed);
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), changed)
        .dismissedAccessEventIds,
    ).toEqual([10]);
  });

  it("keeps confirmations when the server sends a shorter public history tail", () => {
    const storage = memoryStorage();
    open(storage).dismissAccess(access.eventId, events);
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), [
        successfulRun,
      ]).dismissedAccessEventIds,
    ).toEqual([10]);
  });

  it("can confirm a buffered access that has left the server history tail", () => {
    const storage = memoryStorage();
    open(storage).dismissAccess(access.eventId, [successfulRun, access]);
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), [
        successfulRun,
      ]).dismissedAccessEventIds,
    ).toEqual([10]);
  });

  it("preserves synthetic presentation identities without persisting game or credential payloads", () => {
    const storage = memoryStorage();
    const store = open(storage);
    store.dismissAccess("current-access:20:card-instance", events);
    store.dismissAccess("gypsy-rd-reveal:21:choice-instance", events);
    store.dismissExpose(expose.eventId, events);
    expect(
      presentationDismissalsForEvents(open(storage).getSnapshot(), events)
        .dismissedAccessEventIds,
    ).toEqual([
      "current-access:20:card-instance",
      "gypsy-rd-reveal:21:choice-instance",
    ]);
    const saved = [...storage.data.values()].join();
    expect(saved).not.toMatch(
      /Setup|cardDefinitionId|publicPayload|sessionToken|reconnectToken/,
    );
  });

  it("bounds and deduplicates confirmations without merging separate copies of the same card", () => {
    const storage = memoryStorage();
    const store = open(storage);
    const many = Array.from({ length: 40 }, (_, index) =>
      event(index + 1, "access_card", access.publicPayload),
    );
    for (const item of many) store.dismissAccess(item.eventId, many);
    store.dismissAccess(40, many);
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
    store.dismissAccess(access.eventId, events);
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
    expect(() => store.dismissAccess(access.eventId, events)).toThrow(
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
    expect(() => open(storage).dismissAccess(99, events)).toThrow(
      "match_presentation_dismissal_public_event_missing",
    );
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
