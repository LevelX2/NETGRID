import { expect, it } from "vitest";
import { createGameAfterSetup, hashState } from "../index";
import { addIncomeFixtureGripCard } from "./rip-runner-income";
import { addAllAtOnceGripCard } from "./all-at-once-fixture";

it("creates the same explicitly identified synthetic face-down grip card through both fixture entry points", () => {
  const initial = createGameAfterSetup({ seed: "runner-fixture-grip-setup" });
  const a = structuredClone(initial);
  const b = structuredClone(initial);
  const id = "fixture-grip-setup";
  const definitionId = 351;
  for (const [state, add] of [[a, addIncomeFixtureGripCard], [b, addAllAtOnceGripCard]] as const) {
    expect(add(state, definitionId, id)).toBe(id);
    expect(state.runner.grip).toEqual([...initial.runner.grip, id]);
    expect(state.cardInstances[id]).toMatchObject({
      instanceId: id,
      definitionId,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    });
  }
  expect(hashState(a)).toBe(hashState(b));
});
