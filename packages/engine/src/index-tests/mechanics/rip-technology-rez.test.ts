import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import { ripRezFixture } from "../../../../../tests/cards/rip-rez/fixture";

it.each([
  { scored: false, region: false, price: 2, ids: undefined },
  { scored: true, region: false, price: 1, ids: "1109" },
  { scored: true, region: true, price: 0, ids: "1109,1173" },
  { scored: true, region: true, iceId: 1137, price: 0, ids: "1109,1173" },
  { scored: true, region: true, iceId: 1133, price: 6, ids: "1173" },
  { scored: true, region: true, server: "rd" as const, price: 1, ids: "1109" },
])(
  "RIP Technology quotes and pays $price with the exact scored and fort sources",
  (scenario) => {
    const { initial, approach, ice } = ripRezFixture(scenario);
    const action = getLegalActions(approach, "corp").find(
      (a) => a.source === ice && a.type === "rez_ice",
    )!;
    expect(action.costs).toEqual([{ credits: scenario.price }]);
    expect(action.payload?.rezCostReductionSourceDefinitionIds).toBe(
      scenario.ids,
    );
    const next = apply(approach, "corp", (a) => a.actionId === action.actionId);
    expect(next.corp.credits).toBe(approach.corp.credits - scenario.price);
    expect(next.cardInstances[ice]?.rezzed).toBe(true);
    expect(next.corp.clicks).toBe(approach.corp.clicks);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(next, side).publicEvents.at(-1)!;
      expect(event.publicPayload.rezCostReductionSourceDefinitionIds).toBe(
        scenario.ids,
      );
    }
    expect(
      replayEvents(initial, next.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);
