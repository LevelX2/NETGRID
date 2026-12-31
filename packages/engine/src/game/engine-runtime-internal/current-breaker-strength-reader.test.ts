import { expect, it, vi } from "vitest";
import { hashState } from "../../index";
import {
  trioFixture,
  enterTrioEncounter,
  useTrioAction,
} from "../../../../../tests/cards/breaker-trio/fixture";
import { runnerEncounterActionHostForState } from "./runtime-port-bindings";
import { readCurrentBreakerStrength } from "./current-breaker-strength-reader";

it("reads the encounter host only at a bound encounter and preserves signed strength", () => {
  const f = trioFixture([664], "Wall of Static", 2),
    id = f.ids[0]!;
  let outer = useTrioAction(
    f.state,
    (a) => a.type === "pump_breaker" && a.source === id,
  );
  outer = useTrioAction(
    outer,
    (a) => a.type === "break_subroutine" && a.source === id,
  );
  const movement = useTrioAction(outer, (a) => a.type === "continue_run");
  const inner = enterTrioEncounter(movement);
  // Controlled view-state variants to establish the precise phase boundary.
  const approach = structuredClone(inner);
  approach.run!.phase = "approach_ice";
  delete approach.run!.encounteredIceId;
  const retained = structuredClone(inner);
  retained.run!.phase = "movement";
  const zero = structuredClone(inner);
  zero.cardInstances[id]!.counters = { breaker_strength_penalty: 3 };
  const neg = structuredClone(inner);
  neg.cardInstances[id]!.counters = { breaker_strength_penalty: 4 };
  const finished = useTrioAction(inner, (a) => a.type === "continue_run");
  for (const [state, strength, hostCount] of [
    [f.installedState, 2, 0],
    [approach, 2, 0],
    [retained, 2, 0],
    [inner, 3, 1],
    [zero, 0, 1],
    [neg, -1, 1],
    [movement, 2, 0],
    [finished, 2, 0],
  ] as const) {
    const hash = hashState(state);
    const host = vi.fn(runnerEncounterActionHostForState);
    expect(readCurrentBreakerStrength(state, id, host)).toBe(strength);
    expect(host).toHaveBeenCalledTimes(hostCount);
    expect(hashState(state)).toBe(hash);
  }
});
