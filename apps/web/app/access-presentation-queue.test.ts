import {
  actionCueWindow,
  pendingInHistory,
} from "../features/actions/action-cue-window";
import { publicEventIdentity, type CardDefinitionId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { PublicGameEvent } from "@netgrid/shared";

import {
  appendPendingAccessPresentationEvents,
  dismissPendingAccessPresentationEvent,
} from "./access-presentation-queue";

describe("access presentation queue", () => {
  it("keeps four public Rush Hour accesses in event order despite repeated definitions", () => {
    const incoming = [
      access(12, 9143, "Data Wall", 0),
      access(13, 9144, "Urban Renewal", 1),
      access(14, 9143, "Data Wall", 2),
      access(15, 9144, "Urban Renewal", 3),
    ];

    expect(
      appendPendingAccessPresentationEvents([], incoming, []).map((event) => ({
        eventId: event.eventId,
        cardDefinitionId: event.publicPayload.cardDefinitionId,
        accessIndex: event.publicPayload.accessIndex,
      })),
    ).toEqual([
      { eventId: 12, cardDefinitionId: 9143, accessIndex: 0 },
      { eventId: 13, cardDefinitionId: 9144, accessIndex: 1 },
      { eventId: 14, cardDefinitionId: 9143, accessIndex: 2 },
      { eventId: 15, cardDefinitionId: 9144, accessIndex: 3 },
    ]);
  });

  it("retains an access when later unrelated events arrive", () => {
    const pending = appendPendingAccessPresentationEvents(
      [],
      [access(15, 9144, "Urban Renewal", 3)],
      [],
    );
    const next = appendPendingAccessPresentationEvents(
      pending,
      [event(16, "install_card"), event(17, "end_turn")],
      [],
    );

    expect(next.map((item) => item.eventId)).toEqual([15]);
  });

  it("does not requeue dismissed or redacted accesses", () => {
    const redacted = event(100, "access_card", {
      redactedKind: "accessed_card",
    });
    expect(
      appendPendingAccessPresentationEvents(
        [],
        [access(14, 9143, "Data Wall", 2), redacted],
        [14],
      ),
    ).toEqual([]);
  });

  it("never rebinds a queued access to a different damage event after undo", () => {
    const old = access(42, 9143, "Data Wall", 0);
    const prior = publicEventIdentity(old);
    const damage = {
      ...event(42, "play_operation", { damageAmount: 2 }),
      historyRevision: 1,
    };
    expect(pendingInHistory([old], [damage])).toEqual([]);
    expect(pendingInHistory([old], [event(41, "draw_card")])).toEqual([]);
    expect(pendingInHistory([old], [event(43, "draw_card")])).toEqual([old]);
    const replacement = {
      ...access(42, 9144, "Urban Renewal", 0),
      historyRevision: 1,
    };
    const batch = actionCueWindow([replacement], prior);
    if (batch.diagnostic) throw Error(batch.diagnostic.code);
    const queue = appendPendingAccessPresentationEvents(
      pendingInHistory([old], batch.events),
      batch.newEvents,
      [],
    );
    expect(queue).toEqual([replacement]);
    expect(dismissPendingAccessPresentationEvent(queue, prior)).toEqual([
      replacement,
    ]);
    expect(
      dismissPendingAccessPresentationEvent(
        queue,
        publicEventIdentity(replacement),
      ),
    ).toEqual([]);
  });

  it("removes only the acknowledged access", () => {
    const pending = [
      access(14, 9143, "Data Wall", 2),
      access(15, 9144, "Urban Renewal", 3),
    ];
    expect(
      dismissPendingAccessPresentationEvent(
        pending,
        publicEventIdentity(pending[0]!),
      ).map((item) => item.eventId),
    ).toEqual([15]);
  });
});

function access(
  eventId: number,
  cardDefinitionId: CardDefinitionId,
  title: string,
  accessIndex: number,
): PublicGameEvent {
  return event(eventId, "access_card", {
    actor: "runner",
    cardDefinitionId,
    title,
    serverLabel: "R&D",
    accessIndex,
    baseAccessCount: 4,
    effectiveAccessCount: 4,
  });
}

function event(
  eventId: number,
  actionType: string,
  payload: Record<string, unknown> = {},
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: { actionType, ...payload },
  };
}
