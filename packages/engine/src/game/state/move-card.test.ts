import type { CardInstanceId, GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup } from "../../index";
import { moveCard } from "./move-card";

function installedProgram(): { state: GameState; id: CardInstanceId } {
  const state = createGameAfterSetup({ seed: "move-card" });
  const id = "moved-program" as CardInstanceId;
  state.cardInstances[id] = {
    instanceId: id,
    definitionId: 235,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 3,
    counters: { bit: 2 },
    hostedCreditsReserved: true,
  };
  state.runner.rig.programs.push(id);
  return { state, id };
}

describe("moveCard", () => {
  it("ends everything bound to the installation, even for a caller's old copy", () => {
    const { state, id } = installedProgram();

    const moved = moveCard(
      state,
      id,
      { side: "runner", zone: "heap" },
      { faceup: true, rezzed: true },
    );

    expect(state.runner.rig.programs).not.toContain(id);
    expect(state.runner.heap.at(-1)).toBe(id);
    expect(moved).toBe(state.cardInstances[id]);
    expect(moved).toMatchObject({
      instanceId: id,
      definitionId: 235,
      owner: "runner",
      controller: "runner",
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    });
    expect(moved.zone).toEqual({ side: "runner", zone: "heap" });
    expect(moved).not.toHaveProperty("counters");
    expect(moved).not.toHaveProperty("hostedCreditsReserved");
  });

  it("places a card at a given position and in special zones", () => {
    const { state, id } = installedProgram();
    const before = state.runner.grip.slice();

    moveCard(
      state,
      id,
      { side: "runner", zone: "grip" },
      { faceup: true, rezzed: true, index: 1 },
    );
    expect(state.runner.grip).toEqual([before[0], id, ...before.slice(1)]);

    moveCard(
      state,
      id,
      { side: "special", zone: "removed_from_game", visibility: "public" },
      { faceup: true, rezzed: true },
    );
    expect(state.runner.grip).toEqual(before);
    expect(state.specialZones?.removedFromGame).toEqual([id]);
  });
});
