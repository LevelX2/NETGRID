import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { visibleRunnerExposureCreditValue } from "./visible-runner-action-economy";

describe("visible Runner exposure income", () => {
  const shortTerm = 390;
  const broker = 366;
  const filter = 257;

  it.each([
    [1, 3, 3],
    [3, 3, 4],
    [12, 3, 6],
    [12, 0, 0],
  ])(
    "values Short-Term Contract with %i bits over %i actions",
    (bits, actions, total) => {
      expect(
        visibleRunnerExposureCreditValue(
          input([card(shortTerm, bits)]),
          actions,
        ),
      ).toBe(total);
    },
  );

  it("uses the selected maximum only within the visible finite reserve", () => {
    expect(visibleRunnerExposureCreditValue(input([card(1222, 9)]), 3)).toBe(9);
    expect(visibleRunnerExposureCreditValue(input([card(1222, 4)]), 3)).toBe(5);
    expect(visibleRunnerExposureCreditValue(input([card(1222)]), 3)).toBe(3);
  });

  it("shares the action budget between finite and repeatable income", () => {
    const rig = [card(shortTerm, 3), card(broker, 6), card(filter)];
    expect(visibleRunnerExposureCreditValue(input(rig), 3)).toBe(10);
    expect(visibleRunnerExposureCreditValue(input(rig.slice(0, 2)), 3)).toBe(9);
  });

  it("requires visible stored credits and a known usable source", () => {
    const rig = [card(broker), { ...card(filter), known: false }];
    expect(visibleRunnerExposureCreditValue(input(rig), 3)).toBe(3);
  });
});

function card(definitionId: number, bits?: number): VisibleCard {
  return {
    instanceId: String(definitionId),
    definitionId,
    known: true,
    ...(bits === undefined ? {} : { counters: { bit: bits } }),
  };
}

function input(rig: VisibleCard[]): AiDecisionInput {
  return { side: "corp", playerView: { opponent: { rig } } } as AiDecisionInput;
}
