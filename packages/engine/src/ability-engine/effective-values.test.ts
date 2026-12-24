import type { CardInstanceId, GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { icebreakerStrengthModifierFromDeclarativeCounters } from "./effective-values";

describe("declarative effective values", () => {
  it("derives icebreaker strength from each counter producer's declared effect", () => {
    const breakerId = "breaker" as CardInstanceId;
    const state = {
      cardInstances: {
        [breakerId]: {
          id: breakerId,
          definitionId: 591,
          zone: { side: "runner", zone: "rigPrograms" },
          faceup: true,
          rezzed: false,
          advancementCounters: 0,
          strengthModifier: 0,
          counters: { militech: 3, pattel: 2 },
        },
      },
    } as unknown as GameState;

    const otherId = "other_breaker" as CardInstanceId;
    state.cardInstances[otherId] = {
      ...state.cardInstances[breakerId]!,
      instanceId: otherId,
      counters: { militech: 2, pattel: 4 },
    };
    const before = structuredClone(state);
    expect(
      icebreakerStrengthModifierFromDeclarativeCounters(state, breakerId),
    ).toBe(1);
    expect(icebreakerStrengthModifierFromDeclarativeCounters(state, otherId)).toBe(-2);
    expect(state).toEqual(before);
  });
});
