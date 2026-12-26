import { describe, expect, it } from "vitest";
import type { PublicGameEvent, Side } from "@netgrid/shared";

import {
  chronicleTurnContextByEventId,
  chronicleTurnNumberForEvent,
  advanceChronicleTurnContext,
  initialChronicleTurnCursor,
} from "./chronicle-turn-context";

describe("chronicle turn context", () => {
  it("continues from a persisted prefix at every boundary, including end-turn discards", () => {
    // Synthetic public events; the independent timeline follows the active turn,
    // not the actor of an intervening choice or the size of the retained tail.
    const events = [
      event(1, "corp", "mandatory_draw"),
      event(2, "runner", "resolve_choice"),
      event(3, "corp", "end_turn"),
      event(4, "corp", "resolve_choice", { discardResolved: true }),
      event(5, "corp", "resolve_choice", { hiddenZoneAction: "discard_phase", nextTurnSide: "runner" }),
      event(6, "runner", "gain_credit"),
      event(7, "runner", "end_turn", { nextTurnSide: "corp" }),
      event(8, "corp", "mandatory_draw"),
    ];
    const expected = {
      2: { turnNumber: 1, turnSide: "corp" },
      3: { turnNumber: 1, turnSide: "corp" },
      4: { turnNumber: 1, turnSide: "corp" },
      5: { turnNumber: 1, turnSide: "corp" },
      6: { turnNumber: 1, turnSide: "corp" },
      7: { turnNumber: 2, turnSide: "runner" },
      8: { turnNumber: 2, turnSide: "runner" },
      9: { turnNumber: 3, turnSide: "corp" },
    };
    expect(chronicleTurnContextByEventId(events)).toEqual(expected);
    for (let split = 0; split <= events.length; split += 1) {
      let cursor = initialChronicleTurnCursor();
      for (const entry of events.slice(0, split))
        cursor = advanceChronicleTurnContext(cursor, entry).cursor;
      const tail = events.slice(split);
      const continued = chronicleTurnContextByEventId(
        tail,
        JSON.parse(JSON.stringify(cursor)),
      );
      expect(continued).toEqual(
        Object.fromEntries(
          tail.map((entry) => [
            entry.eventId,
            expected[entry.eventId as keyof typeof expected],
          ]),
        ),
      );
    }
  });

  it("keeps all decisions in one turn together and increments only on side change", () => {
    const events = [
      event(1, "corp", "mandatory_draw"),
      event(2, "corp", "gain_credit"),
      event(3, "corp", "end_turn", { nextTurnSide: "runner" }),
      event(4, "runner", "gain_credit"),
      event(5, "runner", "end_turn", { nextTurnSide: "corp" }),
      event(6, "corp", "mandatory_draw"),
      event(7, "corp", "gain_credit"),
    ];

    const context = chronicleTurnContextByEventId(events);

    expect(context[2]).toEqual({
      turnNumber: 1,
      turnSide: "corp",
    });
    expect(context[3]).toEqual({
      turnNumber: 1,
      turnSide: "corp",
    });
    expect(context[5]).toEqual({
      turnNumber: 2,
      turnSide: "runner",
    });
    expect(context[7]).toEqual({
      turnNumber: 3,
      turnSide: "corp",
    });
    expect(chronicleTurnNumberForEvent(events, 8)).toBe(3);
  });

  it("keeps a discard resolution on the turn that just ended", () => {
    const events = [
      event(1, "corp", "end_turn"),
      event(2, "corp", "resolve_choice", {
        discardResolved: true,
        nextTurnSide: "runner",
      }),
      event(3, "runner", "gain_credit"),
    ];

    const context = chronicleTurnContextByEventId(events);

    expect(context[3]).toEqual({
      turnNumber: 1,
      turnSide: "corp",
    });
    expect(context[4]).toEqual({
      turnNumber: 2,
      turnSide: "runner",
    });
  });
});

function event(
  stateVersionAfter: number,
  actor: Side,
  actionType: string,
  extraPayload: Record<string, unknown> = {},
): PublicGameEvent {
  const eventId = stateVersionAfter + 1;
  return {
    eventId,
    type: actionType,
    stateVersionBefore: stateVersionAfter - 1,
    stateVersionAfter,
    visibilityClass: "public",
    publicPayload: { actor, actionType, ...extraPayload },
  };
}
